import mongoose from 'mongoose';
import { ADAPTATION_CONFIG } from '../config/adaptation.config';
import {
  TopicModel,
  UserTopicMasteryModel,
  SubjectModel,
  CourseModel,
} from '../models';
import { addDays, daysBetween } from '../utils/dateHelpers';

export const adaptationEngineService = {
  computeRetentionEstimate(params: {
    masteryScore: number;
    lastStudiedAt?: Date;
    revisionCount: number;
  }): { retentionScore: number; forgettingRisk: 'Low' | 'Medium' | 'High' } {
    if (!params.lastStudiedAt && params.masteryScore === 0) {
      return { retentionScore: 100, forgettingRisk: 'Low' };
    }
    const elapsedDays = params.lastStudiedAt ? daysBetween(params.lastStudiedAt, new Date()) : 0;
    const stabilityFactor = 1 + params.revisionCount * 0.45 + params.masteryScore / 100;
    const decay = Math.min(65, Math.round((elapsedDays * 9) / stabilityFactor));
    const base = Math.max(25, params.masteryScore || 65);
    const retentionScore = Math.max(10, Math.min(100, base - decay));

    let forgettingRisk: 'Low' | 'Medium' | 'High' = 'Low';
    if (retentionScore < ADAPTATION_CONFIG.retentionRiskThresholds.highRiskBelow) {
      forgettingRisk = 'High';
    } else if (retentionScore < ADAPTATION_CONFIG.retentionRiskThresholds.mediumRiskBelow) {
      forgettingRisk = 'Medium';
    }
    return { retentionScore, forgettingRisk };
  },

  computeNextRevisionDate(masteryScore: number): { date: Date; intervalLabel: string } {
    const now = new Date();
    if (masteryScore < ADAPTATION_CONFIG.masteryThresholds.relearnBelow) {
      return {
        date: addDays(now, ADAPTATION_CONFIG.spacedIntervalsDays.weak),
        intervalLabel: 'Same-day reinforcement',
      };
    }
    if (masteryScore < ADAPTATION_CONFIG.masteryThresholds.practiceBelow) {
      return {
        date: addDays(now, ADAPTATION_CONFIG.spacedIntervalsDays.improving),
        intervalLabel: '1-day spaced interval',
      };
    }
    if (masteryScore < ADAPTATION_CONFIG.masteryThresholds.masteredMin) {
      return {
        date: addDays(now, ADAPTATION_CONFIG.spacedIntervalsDays.strong),
        intervalLabel: '4-day consolidation interval',
      };
    }
    return {
      date: addDays(now, ADAPTATION_CONFIG.spacedIntervalsDays.mastered),
      intervalLabel: '14-day mastery review',
    };
  },

  getRecommendedDifficulty(masteryScore: number): 'Beginner' | 'Intermediate' | 'Advanced' {
    if (masteryScore >= 75) return 'Advanced';
    if (masteryScore >= 45) return 'Intermediate';
    return 'Beginner';
  },

  async buildKnowledgeMap(userId: string, subjectId?: string) {
    const topicFilter = subjectId ? { subjectId: new mongoose.Types.ObjectId(subjectId) } : {};
    const [topics, masteries, subjects, courses] = await Promise.all([
      TopicModel.find(topicFilter).sort({ order: 1 }).lean(),
      UserTopicMasteryModel.find({ userId }).lean(),
      SubjectModel.find().lean(),
      CourseModel.find().lean(),
    ]);

    const masteryMap = new Map(masteries.map((m) => [String(m.topicId), m]));
    const subjectMap = new Map(subjects.map((s) => [String(s._id), s.title]));
    const courseMap = new Map(courses.map((c) => [String(c._id), c.title]));

    return topics.map((t) => {
      const m = masteryMap.get(String(t._id));
      const masteryScore = m?.masteryScore ?? 0;
      const prereqs = t.prerequisites || [];
      const isUnlocked =
        prereqs.length === 0 ||
        prereqs.every((pid) => (masteryMap.get(String(pid))?.masteryScore ?? 0) >= 60);

      let status: 'Not Started' | 'Learning' | 'Needs Practice' | 'Mastered' = 'Not Started';
      if (m && (m.attemptsCount > 0 || m.lessonsCompletedIds.length > 0 || masteryScore > 0)) {
        if (masteryScore >= ADAPTATION_CONFIG.masteryThresholds.masteredMin) status = 'Mastered';
        else if (masteryScore >= 55) status = 'Learning';
        else status = 'Needs Practice';
      }

      const { retentionScore, forgettingRisk } = this.computeRetentionEstimate({
        masteryScore,
        lastStudiedAt: m?.lastStudiedAt,
        revisionCount: m?.revisionCount ?? 0,
      });

      let recommendedAction = 'Start the introductory lesson and complete the baseline check.';
      if (!isUnlocked) {
        recommendedAction = 'Complete prerequisite topics first to unlock this module.';
      } else if (masteryScore < ADAPTATION_CONFIG.masteryThresholds.relearnBelow && status !== 'Not Started') {
        recommendedAction = 'Re-read the simplified lesson notes and practice Beginner questions.';
      } else if (masteryScore < ADAPTATION_CONFIG.masteryThresholds.practiceBelow && status !== 'Not Started') {
        recommendedAction = 'Take a 6-question targeted practice quiz to close concept gaps.';
      } else if (masteryScore >= ADAPTATION_CONFIG.masteryThresholds.masteredMin) {
        recommendedAction = 'Attempt Advanced scenario challenges or proceed to the next topic.';
      }

      return {
        id: String(t._id),
        subjectId: String(t.subjectId),
        subjectTitle: subjectMap.get(String(t.subjectId)) || 'Subject',
        courseTitle: courseMap.get(String(t.courseId)) || 'Core Course',
        moduleTitle: 'Module',
        title: t.title,
        order: t.order,
        prerequisites: prereqs.map(String),
        isUnlocked,
        masteryScore,
        status,
        retentionScore,
        forgettingRisk,
        lastStudiedAt: m?.lastStudiedAt?.toISOString(),
        nextRevisionAt: m?.nextRevisionAt?.toISOString(),
        weakConcepts: m?.weakConcepts || [],
        recommendedAction,
      };
    });
  },

  async recommendNextBestStep(userId: string) {
    const nodes = await this.buildKnowledgeMap(userId);
    if (nodes.length === 0) {
      return {
        topicId: '',
        topicTitle: 'Getting Started',
        subjectTitle: 'Curriculum',
        message: 'Explore your Learning Workspace to start your first lesson.',
        recommendedMinutes: 15,
        difficulty: 'Beginner' as const,
        reason: 'No topics seeded yet',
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
      const prefix = strongNode
        ? `Your ${strongNode.title} knowledge is strong (${strongNode.masteryScore}%), but `
        : '';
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

    const nextUnlocked =
      nodes.find((n) => n.isUnlocked && n.status === 'Learning') ||
      nodes.find((n) => n.isUnlocked && n.status === 'Not Started') ||
      nodes[0];

    return {
      topicId: nextUnlocked.id,
      topicTitle: nextUnlocked.title,
      subjectTitle: nextUnlocked.subjectTitle,
      message: `Continue your momentum with ${nextUnlocked.title} in ${nextUnlocked.subjectTitle} (${nextUnlocked.masteryScore}% mastery).`,
      recommendedMinutes: 20,
      difficulty: this.getRecommendedDifficulty(nextUnlocked.masteryScore),
      reason: 'Sequential curriculum progression',
    };
  },
};
