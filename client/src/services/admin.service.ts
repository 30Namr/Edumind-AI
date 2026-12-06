import type { SubjectItem, TopicNode, UserProfile } from '@/types';
import { apiRequest } from './apiClient';

export const adminService = {
  getOverview() {
    return apiRequest<{
      totalStudents: number;
      activeStudents: number;
      totalCourses: number;
      totalTopics: number;
      totalQuizAttempts: number;
      averageMastery: number;
    }>('/admin/overview');
  },
  getStudents() {
    return apiRequest<UserProfile[]>('/admin/students');
  },
  createSubject(payload: { title: string; description: string; icon?: string }) {
    return apiRequest<SubjectItem>('/admin/subjects', { method: 'POST', body: payload });
  },
  deleteSubject(id: string) {
    return apiRequest<{ deleted: boolean }>(`/admin/subjects/${id}`, { method: 'DELETE' });
  },
  createTopic(payload: {
    subjectId: string;
    courseTitle: string;
    moduleTitle: string;
    title: string;
    prerequisites: string[];
  }) {
    return apiRequest<TopicNode>('/admin/topics', { method: 'POST', body: payload });
  },
  createQuestion(payload: {
    topicId: string;
    type: string;
    prompt: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
    difficulty: string;
    skillTested: string;
  }) {
    return apiRequest<{ id: string }>('/admin/questions', { method: 'POST', body: payload });
  },
};
