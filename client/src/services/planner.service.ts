import type { StudyPlanData } from '@/types';
import { apiRequest } from './apiClient';

export const plannerService = {
  getPlans() {
    return apiRequest<StudyPlanData[]>('/study-plans');
  },
  createPlan(payload: {
    goal: string;
    examDate: string;
    dailyStudyDurationMinutes: number;
    subjects: string[];
  }) {
    return apiRequest<StudyPlanData>('/study-plans', {
      method: 'POST',
      body: payload,
    });
  },
  updatePlan(planId: string, payload: Partial<StudyPlanData>) {
    return apiRequest<StudyPlanData>(`/study-plans/${planId}`, {
      method: 'PUT',
      body: payload,
    });
  },
  toggleSessionComplete(planId: string, sessionId: string, completed: boolean) {
    return apiRequest<StudyPlanData>(`/study-plans/${planId}/sessions/${sessionId}`, {
      method: 'PATCH',
      body: { completed },
    });
  },
};
