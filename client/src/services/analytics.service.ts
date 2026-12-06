import type {
  DashboardAnalytics,
  LearningGapItem,
  MistakeAnalysisReport,
  TopicNode,
} from '@/types';
import { apiRequest } from './apiClient';

export const analyticsService = {
  getDashboard() {
    return apiRequest<DashboardAnalytics>('/analytics/dashboard');
  },
  getMasteryMap(subjectId?: string) {
    return apiRequest<TopicNode[]>('/analytics/mastery', { params: { subjectId } });
  },
  getRetention() {
    return apiRequest<{
      disclaimer: string;
      items: TopicNode[];
      curve: { day: string; estimatedRetention: number }[];
    }>('/analytics/retention');
  },
  getGaps() {
    return apiRequest<LearningGapItem[]>('/analytics/gaps');
  },
  getMistakes() {
    return apiRequest<MistakeAnalysisReport>('/analytics/mistakes');
  },
};
