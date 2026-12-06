import type { QuizSession, RevisionTask } from '@/types';
import { apiRequest } from './apiClient';

export const revisionService = {
  getRevisions() {
    return apiRequest<{
      today: RevisionTask[];
      upcoming: RevisionTask[];
      overdue: RevisionTask[];
      completed: RevisionTask[];
    }>('/revisions');
  },
  completeRevision(revisionId: string) {
    return apiRequest<{ updatedMastery: number; nextScheduledAt: string }>(
      `/revisions/${revisionId}/complete`,
      { method: 'POST' }
    );
  },
  rescheduleRevision(revisionId: string, newDate: string) {
    return apiRequest<RevisionTask>(`/revisions/${revisionId}/reschedule`, {
      method: 'POST',
      body: { newDate },
    });
  },
  startQuickRevisionQuiz(topicId: string) {
    return apiRequest<QuizSession>(`/revisions/topic/${topicId}/quick-quiz`, {
      method: 'POST',
    });
  },
};
