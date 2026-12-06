import { query } from '../db';
import { ADAPTATION_CONFIG } from '../config/adaptation.config';

const DAY_MS = 86_400_000;
const daysBetween = (from: Date, to: Date) => Math.max(0, Math.floor((to.getTime() - from.getTime()) / DAY_MS));
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);

export type MasteryStatus = 'Not Started' | 'Learning' | 'Needs Practice' | 'Mastered';
export type ForgettingRisk = 'Low' | 'Medium' | 'High';
export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';

/** One lesson as the learner sees it on the knowledge map (the frontend calls this a "topic"). */
export interface KnowledgeNode {
  id: string;
  courseId: string;
  subjectId: string; // same as courseId (kept for the frontend)
  subjectTitle: string;
  courseTitle: string;
  moduleTitle: string;
  title: string;
  order: number;
  prerequisites: string[];
  isUnlocked: boolean;
  masteryScore: number;
  status: MasteryStatus;
  retentionScore: number;
  forgettingRisk: ForgettingRisk;
  lastStudiedAt?: string;
  nextRevisionAt?: string;
  weakConcepts: string[];
  recommendedAction: string;
}

interface LessonProgressJoin {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  lessonOrder: number;
  prerequisiteIds: string[];
  hasProgress: boolean;
  masteryScore: number;
  completed: boolean;
  attemptsCount: number;
  revisionCount: number;
  lastStudiedAt: Date | null;
  nextRevisionAt: Date | null;
  weakConcepts: string[];
}

export const adaptationEngineService = {
  computeRetentionEstimate(params: { masteryScore: number; lastStudiedAt?: Date | null; revisionCount: number }): {
    retentionScore: number;
    forgettingRisk: ForgettingRisk;
  } {
    if (!params.lastStudiedAt && params.masteryScore === 0) {
      return { retentionScore: 100, forgettingRisk: 'Low' };
    }
    const elapsedDays = params.lastStudiedAt ? daysBetween(params.lastStudiedAt, new Date()) : 0;
    const stabilityFactor = 1 + params.revisionCount * 0.45 + params.masteryScore / 100;
    const decay = Math.min(65, Math.round((elapsedDays * 9) / stabilityFactor));
    const base = Math.max(25, params.masteryScore || 65);
    const retentionScore = Math.max(10, Math.min(100, base - decay));

    let forgettingRisk: ForgettingRisk = 'Low';
    if (retentionScore < ADAPTATION_CONFIG.retentionRiskThresholds.highRiskBelow) forgettingRisk = 'High';
    else if (retentionScore < ADAPTATION_CONFIG.retentionRiskThresholds.mediumRiskBelow) forgettingRisk = 'Medium';
    return { retentionScore, forgettingRisk };
  },

  computeNextRevisionDate(masteryScore: number): { date: Date; intervalLabel: string } {
    const now = new Date();
    const { masteryThresholds, spacedIntervalsDays } = ADAPTATION_CONFIG;
    if (masteryScore < masteryThresholds.relearnBelow) {
      return { date: addDays(now, spacedIntervalsDays.weak), intervalLabel: 'Same-day reinforcement' };
    }
    if (masteryScore < masteryThresholds.practiceBelow) {
      return { date: addDays(now, spacedIntervalsDays.improving), intervalLabel: '1-day spaced interval' };
    }
    if (masteryScore < masteryThresholds.masteredMin) {
      return { date: addDays(now, spacedIntervalsDays.strong), intervalLabel: '4-day consolidation interval' };
    }
    return { date: addDays(now, spacedIntervalsDays.mastered), intervalLabel: '14-day mastery review' };
  },

  getRecommendedDifficulty(masteryScore: number): Difficulty {
    if (masteryScore >= 75) return 'Advanced';
    if (masteryScore >= 45) return 'Intermediate';
    return 'Beginner';
  },

  /** Every lesson with this learner's mastery, lock state and a recommended next action. */
  async buildKnowledgeMap(userId: string, courseId?: string): Promise<KnowledgeNode[]> {
    const { rows } = await query<LessonProgressJoin>(
      `select l.id, l.course_id, c.title as course_title, l.title, l.lesson_order,
              coalesce((select array_agg(p.prerequisite_id) from lesson_prerequisites p where p.lesson_id = l.id), '{}') as prerequisite_ids,
              (lp.id is not null) as has_progress,
              coalesce(lp.mastery_score, 0) as mastery_score, coalesce(lp.completed, false) as completed,
              coalesce(lp.attempts_count, 0) as attempts_count, coalesce(lp.revision_count, 0) as revision_count,
              lp.last_studied_at, lp.next_revision_at, coalesce(lp.weak_concepts, '{}') as weak_concepts
         from lessons l
         join courses c on c.id = l.course_id
         left join lesson_progress lp on lp.lesson_id = l.id and lp.user_id = $1
        order by c.sort_order, c.created_at, c.title, l.lesson_order`,
      [userId]
    );

    const masteryById = new Map(rows.map((r) => [r.id, r.masteryScore]));
    const nodes = rows.map((r): KnowledgeNode => {
      const isUnlocked = r.prerequisiteIds.every((pid) => (masteryById.get(pid) ?? 0) >= 60);

      let status: MasteryStatus = 'Not Started';
      if (r.hasProgress && (r.attemptsCount > 0 || r.completed || r.masteryScore > 0)) {
        if (r.masteryScore >= ADAPTATION_CONFIG.masteryThresholds.masteredMin) status = 'Mastered';
        else if (r.masteryScore >= 55) status = 'Learning';
        else status = 'Needs Practice';
      }

      const { retentionScore, forgettingRisk } = this.computeRetentionEstimate({
        masteryScore: r.masteryScore,
        lastStudiedAt: r.lastStudiedAt,
        revisionCount: r.revisionCount,
      });

      let recommendedAction = 'Start the introductory lesson and complete the baseline check.';
      if (!isUnlocked) {
        recommendedAction = 'Complete prerequisite lessons first to unlock this one.';
      } else if (r.masteryScore < ADAPTATION_CONFIG.masteryThresholds.relearnBelow && status !== 'Not Started') {
        recommendedAction = 'Re-read the simplified lesson notes and practice Beginner questions.';
      } else if (r.masteryScore < ADAPTATION_CONFIG.masteryThresholds.practiceBelow && status !== 'Not Started') {
        recommendedAction = 'Take a 6-question targeted practice quiz to close concept gaps.';
      } else if (r.masteryScore >= ADAPTATION_CONFIG.masteryThresholds.masteredMin) {
        recommendedAction = 'Attempt Advanced scenario challenges or proceed to the next lesson.';
      }

      return {
        id: r.id,
        courseId: r.courseId,
        subjectId: r.courseId,
        subjectTitle: r.courseTitle,
        courseTitle: r.courseTitle,
        moduleTitle: 'Core Concepts & Practice',
        title: r.title,
        order: r.lessonOrder,
        prerequisites: r.prerequisiteIds,
        isUnlocked,
        masteryScore: r.masteryScore,
        status,
        retentionScore,
        forgettingRisk,
        lastStudiedAt: r.lastStudiedAt?.toISOString(),
        nextRevisionAt: r.nextRevisionAt?.toISOString(),
        weakConcepts: r.weakConcepts,
        recommendedAction,
      };
    });

    return courseId ? nodes.filter((n) => n.courseId === courseId) : nodes;
  },

  /** `enrolledCourseIds`: when given (and not empty), only lessons from those courses are recommended. */
  async recommendNextBestStep(userId: string, existing?: KnowledgeNode[], enrolledCourseIds?: Set<string>) {
    const everything = existing ?? (await this.buildKnowledgeMap(userId));
    const mine = enrolledCourseIds && enrolledCourseIds.size > 0 ? everything.filter((n) => enrolledCourseIds.has(n.courseId)) : [];
    const nodes = mine.length > 0 ? mine : everything;
    if (nodes.length === 0) {
      return {
        topicId: '',
        topicTitle: 'Getting Started',
        subjectTitle: 'Curriculum',
        message: 'Explore your Learning Workspace to start your first lesson.',
        recommendedMinutes: 15,
        difficulty: 'Beginner' as Difficulty,
        reason: 'No lessons available yet',
      };
    }

    const highRisk = nodes.find((n) => n.isUnlocked && n.forgettingRisk === 'High' && n.masteryScore > 0);
    if (highRisk) {
      return {
        topicId: highRisk.id,
        topicTitle: highRisk.title,
        subjectTitle: highRisk.subjectTitle,
        message: `Your retention estimate for ${highRisk.title} is dropping. Spend 15 minutes revising ${highRisk.title} today before moving forward.`,
        recommendedMinutes: 15,
        difficulty: this.getRecommendedDifficulty(highRisk.masteryScore),
        reason: 'High forgetting risk',
      };
    }

    const weakNode = nodes.find((n) => n.isUnlocked && n.status === 'Needs Practice');
    const strongNode = nodes.find((n) => n.masteryScore >= 75);
    if (weakNode) {
      const prefix = strongNode ? `Your ${strongNode.title} knowledge is strong (${strongNode.masteryScore}%), but ` : '';
      return {
        topicId: weakNode.id,
        topicTitle: weakNode.title,
        subjectTitle: weakNode.subjectTitle,
        message: `${prefix}${weakNode.title} needs more practice (${weakNode.masteryScore}%). Today, spend 15 minutes reviewing ${weakNode.title} before advancing.`,
        recommendedMinutes: 15,
        difficulty: this.getRecommendedDifficulty(weakNode.masteryScore),
        reason: 'Low mastery threshold',
      };
    }

    const next =
      nodes.find((n) => n.isUnlocked && n.status === 'Learning') ||
      nodes.find((n) => n.isUnlocked && n.status === 'Not Started') ||
      nodes[0];
    return {
      topicId: next.id,
      topicTitle: next.title,
      subjectTitle: next.subjectTitle,
      message: `Continue your momentum with ${next.title} in ${next.subjectTitle} (${next.masteryScore}% mastery).`,
      recommendedMinutes: 20,
      difficulty: this.getRecommendedDifficulty(next.masteryScore),
      reason: 'Sequential curriculum progression',
    };
  },
};
