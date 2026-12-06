import type { DifficultyLevel, QuizAttemptResult, QuizSession } from '@/types';
import { apiRequest } from './apiClient';

export const examService = {
  generateMockExam(payload: {
    subjectId: string;
    topicIds: string[];
    examDate: string;
    difficulty: DifficultyLevel;
    durationMinutes: number;
    questionCount: number;
  }) {
    return apiRequest<QuizSession>('/exams/generate', {
      method: 'POST',
      body: payload,
    });
  },
  submitMockExam(
    examId: string,
    payload: {
      answers: { questionId: string; answer: string; responseTimeMs?: number }[];
      timeTakenSeconds: number;
    }
  ) {
    return apiRequest<QuizAttemptResult>(`/exams/${examId}/submit`, {
      method: 'POST',
      body: payload,
    });
  },
};
