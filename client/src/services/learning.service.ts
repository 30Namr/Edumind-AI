import type { LessonData, SubjectItem, TopicNode } from '@/types';
import { apiRequest } from './apiClient';

export const learningService = {
  getSubjects() {
    return apiRequest<SubjectItem[]>('/subjects');
  },
  getSubjectById(subjectId: string) {
    return apiRequest<{
      subject: SubjectItem;
      courses: {
        id: string;
        title: string;
        modules: {
          id: string;
          title: string;
          topics: TopicNode[];
        }[];
      }[];
    }>(`/subjects/${subjectId}`);
  },
  getTopics(params?: { subjectId?: string; search?: string }) {
    return apiRequest<TopicNode[]>('/topics', { params });
  },
  getTopicById(topicId: string) {
    return apiRequest<{
      topic: TopicNode;
      lessons: LessonData[];
      quizHistory: { id: string; score: number; accuracy: number; createdAt: string }[];
    }>(`/topics/${topicId}`);
  },
  enrollInCourse(courseId: string) {
    return apiRequest<unknown>(`/courses/${courseId}/enroll`, { method: 'POST' });
  },
  leaveCourse(courseId: string) {
    return apiRequest<{ dropped: boolean }>(`/courses/${courseId}/enroll`, { method: 'DELETE' });
  },
  getLessonById(lessonId: string) {
    return apiRequest<LessonData>(`/lessons/${lessonId}`);
  },
  completeLesson(lessonId: string, timeSpentMinutes: number) {
    return apiRequest<{
      completed: boolean;
      masteryScore: number;
      courseProgress?: { completedLessons: number; totalLessons: number; progressPercentage: number };
    }>(`/lessons/${lessonId}/complete`, {
      method: 'POST',
      body: { timeSpentMinutes },
    });
  },
};
