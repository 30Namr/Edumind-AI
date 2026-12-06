import type { Response } from 'express';
import { isUuid, query } from '../db';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { adaptationEngineService } from '../services/adaptationEngine.service';
import { dashboardService } from '../services/dashboard.service';
import { asyncHandler } from '../utils/asyncHandler';

export const getDashboard = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  res.json({ success: true, data: await dashboardService.build(req.user!.userId) });
});

export const getMasteryMap = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const subjectId = typeof req.query.subjectId === 'string' && isUuid(req.query.subjectId) ? req.query.subjectId : undefined;
  res.json({ success: true, data: await adaptationEngineService.buildKnowledgeMap(req.user!.userId, subjectId) });
});

export const getRetention = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nodes = await adaptationEngineService.buildKnowledgeMap(req.user!.userId);
  const studied = nodes.filter((n) => n.masteryScore > 0);
  const average = studied.length > 0 ? Math.round(studied.reduce((a, b) => a + b.retentionScore, 0) / studied.length) : 92;
  const curve = ['Day 1', 'Day 3', 'Day 7', 'Day 14', 'Day 30'].map((day, idx) => ({
    day,
    estimatedRetention: Math.max(25, average - idx * 7),
  }));

  res.json({
    success: true,
    data: {
      disclaimer:
        'Retention scores are learning estimates calculated from study recency, quiz performance, and revision intervals rather than scientifically exact measurements.',
      items: studied.length > 0 ? studied : nodes.slice(0, 8),
      curve,
    },
  });
});

export const getGaps = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nodes = await adaptationEngineService.buildKnowledgeMap(req.user!.userId);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  const gaps = nodes
    .filter((n) => n.masteryScore > 0 && n.masteryScore < 65)
    .map((n) => {
      const weakPrereq = n.prerequisites.map((pid) => nodeMap.get(pid)).find((p) => p && p.masteryScore < 70);
      return {
        id: `gap-${n.id}`,
        topicId: n.id,
        topicTitle: n.title,
        subjectTitle: n.subjectTitle,
        gapIdentified: weakPrereq
          ? `Before continuing ${n.title}, revise prerequisite topic "${weakPrereq.title}" (${weakPrereq.masteryScore}% mastery).`
          : `Low mastery (${n.masteryScore}%) detected in ${n.title}.`,
        evidence: `Current mastery is ${n.masteryScore}% with estimated retention at ${n.retentionScore}%.`,
        severity: n.masteryScore < 40 ? 'High' : 'Medium',
        recommendedAction: n.recommendedAction,
        prerequisiteTopic: weakPrereq?.title,
      };
    });

  res.json({ success: true, data: gaps });
});

const MISTAKE_CATEGORIES = [
  { category: 'Conceptual misunderstanding', recommendation: 'Re-read the Simple Explanation and Real-World Example before retaking practice questions.' },
  { category: 'Calculation error', recommendation: 'Write down intermediate values step-by-step before selecting an answer.' },
  { category: 'Memory failure', recommendation: 'Complete a 5-minute spaced revision flashcard session today.' },
  { category: 'Misreading the question', recommendation: 'Highlight negative keywords (NOT, EXCEPT, ALWAYS) in the prompt first.' },
  { category: 'Logical reasoning error', recommendation: 'Trace execution order line-by-line on small sample inputs.' },
  { category: 'Careless mistake', recommendation: 'Pause 5 seconds to verify your selected option before submitting.' },
];

export const getMistakes = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const [counts, repeated, trend] = await Promise.all([
    query<{ category: string; n: number }>('select category, count(*)::int as n from learning_mistakes where user_id = $1 group by category', [userId]),
    query<{ concept: string; category: string; occurrences: number }>(
      `select concept, mode() within group (order by category) as category, count(*)::int as occurrences
         from learning_mistakes where user_id = $1 group by concept having count(*) >= 2 order by occurrences desc limit 6`,
      [userId]
    ),
    query<{ date: string; errors: number; accuracy: number }>(
      `select * from (select to_char(completed_at, 'YYYY-MM-DD') as date, (total_questions - correct_answers) as errors, score as accuracy
                        from quiz_results where user_id = $1 order by completed_at desc limit 10) recent order by date`,
      [userId]
    ),
  ]);
  const countOf = new Map(counts.rows.map((c) => [c.category, c.n]));
  const tipOf = new Map(MISTAKE_CATEGORIES.map((c) => [c.category, c.recommendation]));

  res.json({
    success: true,
    data: {
      categoryCounts: MISTAKE_CATEGORIES.map((c) => ({ ...c, count: countOf.get(c.category) ?? 0 })),
      repeatedMistakes: repeated.rows.map((r) => ({
        concept: r.concept,
        occurrences: r.occurrences,
        category: r.category,
        tip: tipOf.get(r.category) ?? 'Review this concept and practise it again.',
      })),
      trendPoints: trend.rows,
    },
  });
});
