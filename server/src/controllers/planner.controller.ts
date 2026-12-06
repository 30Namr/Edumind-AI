import type { Response } from 'express';
import { isUuid, query, transaction } from '../db';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { adaptationEngineService } from '../services/adaptationEngine.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

interface PlanRow {
  id: string;
  goal: string;
  examDate: string;
  dailyStudyDurationMinutes: number;
  subjects: string[];
  adaptationNote: string;
}
interface SessionRow {
  id: string;
  planId: string;
  day: string;
  sessionDate: string;
  subjectTitle: string;
  topicTitle: string;
  durationMinutes: number;
  activityType: string;
  completed: boolean;
}

const formatPlan = (p: PlanRow, sessions: SessionRow[]) => ({
  id: p.id,
  goal: p.goal,
  examDate: p.examDate,
  dailyStudyDurationMinutes: p.dailyStudyDurationMinutes,
  subjects: p.subjects,
  adaptationNote: p.adaptationNote,
  sessions: sessions
    .filter((s) => s.planId === p.id)
    .map((s) => ({
      id: s.id,
      day: s.day,
      date: s.sessionDate,
      subjectTitle: s.subjectTitle,
      topicTitle: s.topicTitle,
      durationMinutes: s.durationMinutes,
      activityType: s.activityType,
      completed: s.completed,
    })),
});

async function loadPlans(userId: string, planId?: string) {
  const plans = await query<PlanRow>(
    `select id, goal, exam_date, daily_study_duration_minutes, subjects, adaptation_note from study_plans
      where user_id = $1 ${planId ? 'and id = $2' : ''} order by created_at desc`,
    planId ? [userId, planId] : [userId]
  );
  const sessions = plans.rows.length
    ? await query<SessionRow>(
        `select id, plan_id, day, session_date, subject_title, topic_title, duration_minutes, activity_type, completed
           from study_plan_sessions where plan_id = any($1::uuid[]) order by position`,
        [plans.rows.map((p) => p.id)]
      )
    : { rows: [] as SessionRow[] };
  return plans.rows.map((p) => formatPlan(p, sessions.rows));
}

export const getStudyPlans = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  res.json({ success: true, data: await loadPlans(req.user!.userId) });
});

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const createStudyPlan = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const { goal, examDate, dailyStudyDurationMinutes = 45, subjects = [] } = req.body ?? {};

  if (typeof goal !== 'string' || !goal.trim()) throw new ApiError(400, 'Please describe your goal.');
  if (typeof examDate !== 'string' || !examDate.trim()) throw new ApiError(400, 'Please choose a target date.');
  const minutes = Math.round(Number(dailyStudyDurationMinutes));
  if (!Number.isFinite(minutes) || minutes < 5 || minutes > 600) throw new ApiError(400, 'Daily study time must be between 5 and 600 minutes.');
  const subjectList = (Array.isArray(subjects) ? subjects : []).filter((s): s is string => typeof s === 'string').slice(0, 20);

  // Weakest lessons first: the plan spends the early week on what needs the most work.
  const nodes = await adaptationEngineService.buildKnowledgeMap(userId);
  const prioritized = [...nodes].sort((a, b) => a.masteryScore - b.masteryScore).slice(0, 5);

  const sessions = DAY_NAMES.map((day, idx) => {
    const target = prioritized[idx % Math.max(1, prioritized.length)];
    return {
      day,
      date: new Date(Date.now() + idx * 86_400_000).toISOString().slice(0, 10),
      subjectTitle: target?.subjectTitle || subjectList[0] || 'Core Subject',
      topicTitle: idx === 4 ? 'Spaced Revision & Weak Concept Review' : idx === 5 ? 'Timed Mock Assessment' : target?.title || 'Core Fundamentals',
      durationMinutes: minutes,
      activityType: idx === 4 ? 'Revision' : idx === 5 ? 'Mock Test' : 'Lesson',
    };
  });

  const planId = await transaction(async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      `insert into study_plans (user_id, goal, exam_date, daily_study_duration_minutes, subjects, adaptation_note)
       values ($1, $2, $3, $4, $5::text[], $6) returning id`,
      [
        userId,
        goal.trim().slice(0, 300),
        examDate.trim().slice(0, 40),
        minutes,
        subjectList,
        'Prioritized lower-mastery topics earlier in the week, followed by Friday spaced revision and Saturday mock testing.',
      ]
    );
    for (const [position, s] of sessions.entries()) {
      await tx.query(
        `insert into study_plan_sessions (plan_id, position, day, session_date, subject_title, topic_title, duration_minutes, activity_type)
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [rows[0].id, position, s.day, s.date, s.subjectTitle, s.topicTitle, s.durationMinutes, s.activityType]
      );
    }
    return rows[0].id;
  });

  res.status(201).json({ success: true, data: (await loadPlans(userId, planId))[0] });
});

export const togglePlanSession = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id, sessionId } = req.params;
  if (!isUuid(id) || !isUuid(sessionId)) throw new ApiError(404, 'Study plan not found.');

  const updated = await query(
    `update study_plan_sessions s set completed = $3
       from study_plans p where s.id = $2 and s.plan_id = p.id and p.id = $1 and p.user_id = $4`,
    [id, sessionId, Boolean(req.body?.completed), req.user!.userId]
  );
  if (updated.rowCount === 0) throw new ApiError(404, 'Study plan not found.');
  res.json({ success: true, data: (await loadPlans(req.user!.userId, id))[0] });
});
