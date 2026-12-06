import type { DifficultyLevel, QuizAttemptResult, QuizSession } from '@/types';
import { apiRequest } from './apiClient';

export const quizService = {
  generateQuiz(payload: {
    subjectId?: string;
    topicId?: string;
    difficulty?: DifficultyLevel;
    questionCount?: number;
  }) {
    return apiRequest<QuizSession>('/quizzes/generate', {
      method: 'POST',
      body: payload,
    });
  },
  submitQuiz(
    quizId: string,
    payload: {
      answers: { questionId: string; answer: string; responseTimeMs?: number }[];
      timeTakenSeconds: number;
    }
  ) {
    return apiRequest<QuizAttemptResult>(`/quizzes/${quizId}/submit`, {
      method: 'POST',
      body: payload,
    });
  },
  getHistory() {
    return apiRequest<
      {
        id: string;
        topicTitle: string;
        subjectTitle: string;
        score: number;
        totalQuestions: number;
        accuracy: number;
        timeTakenSeconds: number;
        completedAt: string;
      }[]
    >('/quizzes/history');
  },
};
