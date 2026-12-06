import type { Response } from 'express';
import { isUuid, query, transaction } from '../db';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { activityService } from '../services/activity.service';
import { adaptationEngineService } from '../services/adaptationEngine.service';
import { quizService } from '../services/quiz.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

type Bucket = 'today' | 'upcoming' | 'overdue' | 'completed';

export const getRevisions = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const [schedules, nodes] = await Promise.all([
    query<{ id: string; lessonId: string; scheduledFor: Date; completed: boolean; intervalLabel: string }>(
      'select id, lesson_id, scheduled_for, completed, interval_label from revision_schedule where user_id = $1 order by scheduled_for',
      [userId]
    ),
    adaptationEngineService.buildKnowledgeMap(userId),
  ]);
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const tomorrowStart = new Date(todayStart.getTime() + 86_400_000);

  const buckets: Record<Bucket, unknown[]> = { today: [], upcoming: [], overdue: [], completed: [] };
  for (const s of schedules.rows) {
    const node = nodeById.get(s.lessonId);
    let bucket: Bucket;
    if (s.completed) bucket = 'completed';
    else if (s.scheduledFor < todayStart) bucket = 'overdue';
    else if (s.scheduledFor < tomorrowStart) bucket = 'today';
    else bucket = 'upcoming';

    buckets[bucket].push({
      id: s.id,
      topicId: s.lessonId,
      topicTitle: node?.title || 'Lesson',
      subjectTitle: node?.subjectTitle || 'Course',
      scheduledFor: s.scheduledFor.toISOString(),
      bucket,
      masteryScore: node?.masteryScore ?? 0,
      retentionScore: node?.retentionScore ?? 80,
      forgettingRisk: node?.forgettingRisk || 'Low',
      intervalLabel: s.intervalLabel,
    });
  }
  res.json({ success: true, data: buckets });
});

export const completeRevision = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  if (!isUuid(req.params.id)) throw new ApiError(404, 'Revision item not found.');

  const result = await transaction(async (tx) => {
    const rev = (
      await tx.query<{ id: string; lessonId: string; courseId: string }>(
        'select id, lesson_id, course_id from revision_schedule where id = $1 and user_id = $2 and not completed for update',
        [req.params.id, userId]
      )
    ).rows[0];
    if (!rev) throw new ApiError(404, 'Revision item not found.');

    await tx.query('update revision_schedule set completed = true, completed_at = now() where id = $1', [rev.id]);

    const current = (
      await tx.query<{ masteryScore: number }>('select mastery_score from lesson_progress where user_id = $1 and lesson_id = $2 for update', [userId, rev.lessonId])
    ).rows[0];
    const updatedMastery = Math.min(100, (current?.masteryScore ?? 0) + 8);
    const next = adaptationEngineService.computeNextRevisionDate(updatedMastery);

    await tx.query(
      `insert into lesson_progress (user_id, lesson_id, course_id, mastery_score, revision_count, last_revised_at, last_studied_at, next_revision_at)
       values ($1, $2, $3, $4, 1, now(), now(), $5)
       on conflict (user_id, lesson_id) do update
          set mastery_score = excluded.mastery_score, revision_count = lesson_progress.revision_count + 1,
              last_revised_at = now(), last_studied_at = now(), next_revision_at = excluded.next_revision_at, updated_at = now()`,
      [userId, rev.lessonId, rev.courseId, updatedMastery, next.date]
    );
    await tx.query(
      `insert into revision_schedule (user_id, lesson_id, course_id, scheduled_for, interval_label)
       values ($1, $2, $3, $4, $5)
       on conflict (user_id, lesson_id) where completed = false
       do update set scheduled_for = excluded.scheduled_for, interval_label = excluded.interval_label`,
      [userId, rev.lessonId, rev.courseId, next.date, next.intervalLabel]
    );
    await activityService.recordStudy(tx, userId, { type: 'revision', minutes: 10, lessonId: rev.lessonId });

    return { updatedMastery, nextScheduledAt: next.date.toISOString() };
  });

  res.json({ success: true, data: result });
});

export const rescheduleRevision = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!isUuid(req.params.id)) throw new ApiError(404, 'Revision item not found.');
  const requested = req.body?.newDate ? new Date(req.body.newDate) : new Date(Date.now() + 86_400_000);
  if (Number.isNaN(requested.getTime())) throw new ApiError(400, 'Please provide a valid date.');

  const updated = await query<{ id: string; lessonId: string; scheduledFor: Date; intervalLabel: string }>(
    `update revision_schedule set scheduled_for = $3 where id = $1 and user_id = $2 and not completed
     returning id, lesson_id, scheduled_for, interval_label`,
    [req.params.id, req.user!.userId, requested]
  );
  const row = updated.rows[0];
  if (!row) throw new ApiError(404, 'Revision item not found.');
  res.json({ success: true, data: { ...row, topicId: row.lessonId, scheduledFor: row.scheduledFor.toISOString() } });
});

export const startQuickRevisionQuiz = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!isUuid(req.params.topicId)) throw new ApiError(404, 'Lesson not found.');
  const quiz = await quizService.generate({
    userId: req.user!.userId,
    lessonId: req.params.topicId,
    difficulty: 'Intermediate',
    questionCount: 5,
  });
  res.status(201).json({ success: true, data: quiz });
});
