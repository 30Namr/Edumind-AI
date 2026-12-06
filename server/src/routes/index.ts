import { Router } from 'express';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware';
import { loginLimiter, passwordResetLimiter, registerLimiter } from '../middleware/rateLimit.middleware';
import {
  changePassword,
  completeOnboarding,
  forgotPassword,
  getAuthConfig,
  getMe,
  googleLogin,
  login,
  logout,
  register,
  resetPassword,
  updateProfile,
} from '../controllers/auth.controller';
import {
  completeLesson,
  enrollInCourse,
  getLessonById,
  getMyEnrollments,
  getSubjectById,
  getSubjects,
  getTopicById,
  getTopics,
  leaveCourse,
} from '../controllers/learning.controller';
import { generateMockExam, generateQuiz, getQuizHistory, submitQuiz } from '../controllers/quiz.controller';
import { getDashboard, getGaps, getMasteryMap, getMistakes, getRetention } from '../controllers/analytics.controller';
import { completeRevision, getRevisions, rescheduleRevision, startQuickRevisionQuiz } from '../controllers/revision.controller';
import { createStudyPlan, getStudyPlans, togglePlanSession } from '../controllers/planner.controller';
import {
  clearConversation,
  explainConcept,
  generateStudioContent,
  getConversations,
  getSavedContent,
  getStudyHistory,
  tutorChat,
  updateSavedContent,
} from '../controllers/ai.controller';
import { getAchievements } from '../controllers/achievements.controller';
import { createCourse, createLesson, createQuestion, deleteCourse, getAdminOverview, getStudents } from '../controllers/admin.controller';

const router = Router();

// ---- Authentication & account ------------------------------------------------------------------
router.get('/auth/config', getAuthConfig);
router.post('/auth/register', registerLimiter, register);
router.post('/auth/login', loginLimiter, login);
router.post('/auth/google', loginLimiter, googleLogin);
router.post('/auth/forgot-password', passwordResetLimiter, forgotPassword);
router.post('/auth/reset-password', passwordResetLimiter, resetPassword);
router.post('/auth/logout', requireAuth, logout);
router.get('/auth/me', requireAuth, getMe);
router.put('/auth/profile', requireAuth, updateProfile);
router.put('/auth/password', requireAuth, loginLimiter, changePassword);
router.post('/onboarding/complete', requireAuth, completeOnboarding);

// ---- Courses, lessons & enrollments ------------------------------------------------------------
// "subjects" is the frontend's name for courses; both URLs work.
router.get('/courses', requireAuth, getSubjects);
router.get('/courses/:id', requireAuth, getSubjectById);
router.post('/courses/:id/enroll', requireAuth, enrollInCourse);
router.delete('/courses/:id/enroll', requireAuth, leaveCourse);
router.get('/me/enrollments', requireAuth, getMyEnrollments);
router.get('/subjects', requireAuth, getSubjects);
router.get('/subjects/:id', requireAuth, getSubjectById);
router.get('/topics', requireAuth, getTopics);
router.get('/topics/:id', requireAuth, getTopicById);
router.get('/lessons/:id', requireAuth, getLessonById);
router.post('/lessons/:id/complete', requireAuth, completeLesson);

// ---- Adaptive quizzes & mock exams -------------------------------------------------------------
router.post('/quizzes/generate', requireAuth, generateQuiz);
router.get('/quizzes/history', requireAuth, getQuizHistory);
router.post('/quizzes/:id/submit', requireAuth, submitQuiz);
router.post('/exams/generate', requireAuth, generateMockExam);
router.post('/exams/:id/submit', requireAuth, submitQuiz);

// ---- Analytics, knowledge map, gaps, mistakes, retention ---------------------------------------
router.get('/analytics/dashboard', requireAuth, getDashboard);
router.get('/analytics/mastery', requireAuth, getMasteryMap);
router.get('/analytics/retention', requireAuth, getRetention);
router.get('/analytics/gaps', requireAuth, getGaps);
router.get('/analytics/mistakes', requireAuth, getMistakes);

// ---- Spaced revision & study planner -----------------------------------------------------------
router.get('/revisions', requireAuth, getRevisions);
router.post('/revisions/topic/:topicId/quick-quiz', requireAuth, startQuickRevisionQuiz);
router.post('/revisions/:id/complete', requireAuth, completeRevision);
router.post('/revisions/:id/reschedule', requireAuth, rescheduleRevision);
router.get('/study-plans', requireAuth, getStudyPlans);
router.post('/study-plans', requireAuth, createStudyPlan);
router.patch('/study-plans/:id/sessions/:sessionId', requireAuth, togglePlanSession);

// ---- AI study assistant & content studio -------------------------------------------------------
router.post('/ai/tutor', requireAuth, tutorChat);
router.get('/ai/conversations', requireAuth, getConversations);
router.get('/ai/history', requireAuth, getStudyHistory);
router.delete('/ai/conversations/:id', requireAuth, clearConversation);
router.post('/ai/explain', requireAuth, explainConcept);
router.post('/ai/generate-content', requireAuth, generateStudioContent);
router.get('/ai/library', requireAuth, getSavedContent);
router.put('/ai/library/:id', requireAuth, updateSavedContent);

// ---- Achievements ------------------------------------------------------------------------------
router.get('/achievements', requireAuth, getAchievements);

// ---- Administration (admin role only) ----------------------------------------------------------
router.get('/admin/overview', requireAuth, requireAdmin, getAdminOverview);
router.get('/admin/students', requireAuth, requireAdmin, getStudents);
router.post('/admin/subjects', requireAuth, requireAdmin, createCourse);
router.delete('/admin/subjects/:id', requireAuth, requireAdmin, deleteCourse);
router.post('/admin/topics', requireAuth, requireAdmin, createLesson);
router.post('/admin/questions', requireAuth, requireAdmin, createQuestion);

export default router;
