import { Router } from 'express';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware';
import {
  completeOnboarding,
  forgotPassword,
  getAuthConfig,
  getMe,
  googleLogin,
  login,
  register,
  resetPassword,
  updateProfile,
} from '../controllers/auth.controller';
import {
  loginLimiter,
  passwordResetLimiter,
  registerLimiter,
} from '../middleware/rateLimit.middleware';
import {
  completeLesson,
  getSubjectById,
  getSubjects,
  getTopicById,
  getTopics,
} from '../controllers/learning.controller';
import { generateQuiz, getQuizHistory, submitQuiz } from '../controllers/quiz.controller';
import {
  getDashboard,
  getGaps,
  getMasteryMap,
  getMistakes,
  getRetention,
} from '../controllers/analytics.controller';
import {
  clearConversation,
  completeRevision,
  createAdminSubject,
  createStudyPlan,
  explainConcept,
  generateMockExam,
  generateStudioContent,
  getAchievements,
  getAdminOverview,
  getConversations,
  getRevisions,
  getSavedContent,
  getStudyPlans,
  rescheduleRevision,
  togglePlanSession,
  tutorChat,
  updateSavedContent,
} from '../controllers/revisionPlannerAiAdmin.controller';

const router = Router();

// Auth
router.get('/auth/config', getAuthConfig);
router.post('/auth/register', registerLimiter, register);
router.post('/auth/login', loginLimiter, login);
router.post('/auth/google', loginLimiter, googleLogin);
router.post('/auth/forgot-password', passwordResetLimiter, forgotPassword);
router.post('/auth/reset-password', passwordResetLimiter, resetPassword);
router.get('/auth/me', requireAuth, getMe);
router.put('/auth/profile', requireAuth, updateProfile);
router.post('/onboarding/complete', requireAuth, completeOnboarding);

// Curriculum & Learning Workspace
router.get('/subjects', requireAuth, getSubjects);
router.get('/subjects/:id', requireAuth, getSubjectById);
router.get('/topics', requireAuth, getTopics);
router.get('/topics/:id', requireAuth, getTopicById);
router.post('/lessons/:id/complete', requireAuth, completeLesson);

// Adaptive Quiz & Mock Exams
router.post('/quizzes/generate', requireAuth, generateQuiz);
router.post('/quizzes/:id/submit', requireAuth, submitQuiz);
router.get('/quizzes/history', requireAuth, getQuizHistory);
router.post('/exams/generate', requireAuth, generateMockExam);
router.post('/exams/:id/submit', requireAuth, submitQuiz);

// Analytics, Knowledge Map, Gaps, Mistakes, Retention
router.get('/analytics/dashboard', requireAuth, getDashboard);
router.get('/analytics/mastery', requireAuth, getMasteryMap);
router.get('/analytics/retention', requireAuth, getRetention);
router.get('/analytics/gaps', requireAuth, getGaps);
router.get('/analytics/mistakes', requireAuth, getMistakes);

// Smart Spaced Revision
router.get('/revisions', requireAuth, getRevisions);
router.post('/revisions/:id/complete', requireAuth, completeRevision);
router.post('/revisions/:id/reschedule', requireAuth, rescheduleRevision);

// Adaptive Study Planner
router.get('/study-plans', requireAuth, getStudyPlans);
router.post('/study-plans', requireAuth, createStudyPlan);
router.patch('/study-plans/:id/sessions/:sessionId', requireAuth, togglePlanSession);

// AI Tutor & Content Studio
router.post('/ai/tutor', requireAuth, tutorChat);
router.get('/ai/conversations', requireAuth, getConversations);
router.delete('/ai/conversations/:id', requireAuth, clearConversation);
router.post('/ai/explain', requireAuth, explainConcept);
router.post('/ai/generate-content', requireAuth, generateStudioContent);
router.get('/ai/library', requireAuth, getSavedContent);
router.put('/ai/library/:id', requireAuth, updateSavedContent);

// Achievements
router.get('/achievements', requireAuth, getAchievements);

// Admin
router.get('/admin/overview', requireAuth, requireAdmin, getAdminOverview);
router.post('/admin/subjects', requireAuth, requireAdmin, createAdminSubject);

export default router;
