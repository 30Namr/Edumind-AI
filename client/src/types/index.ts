export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type MasteryStatus = 'Not Started' | 'Learning' | 'Needs Practice' | 'Mastered';
export type ExplanationMode =
  | 'simple_english'
  | 'beginner'
  | 'real_world'
  | 'step_by_step'
  | 'hindi'
  | 'hinglish';

export interface UserPreferences {
  preferredLanguage: string;
  explanationStyle: ExplanationMode;
  dailyStudyGoalMinutes: number;
  notificationsEnabled: boolean;
  darkMode: boolean;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: 'student' | 'admin';
  profileImage?: string;
  educationLevel: string;
  classOrSemester: string;
  preferredSubjects: string[];
  learningGoals: string;
  onboardingCompleted: boolean;
  streakDays: number;
  totalStudyMinutes: number;
  preferences: UserPreferences;
}

export interface SubjectItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  icon: string;
  courseCount: number;
  topicCount: number;
  // course catalogue + this learner's enrollment (present on /subjects and /courses)
  category?: string;
  difficultyLevel?: DifficultyLevel;
  lessonCount?: number;
  enrolled?: boolean;
  enrollmentStatus?: 'active' | 'completed' | 'dropped' | null;
  completedLessons?: number;
  progressPercentage?: number;
}

export interface TopicNode {
  id: string;
  subjectId: string;
  subjectTitle: string;
  courseTitle: string;
  moduleTitle: string;
  title: string;
  order: number;
  prerequisites: string[];
  isUnlocked: boolean;
  masteryScore: number;
  status: MasteryStatus;
  retentionScore: number;
  forgettingRisk: 'Low' | 'Medium' | 'High';
  lastStudiedAt?: string;
  nextRevisionAt?: string;
  weakConcepts: string[];
  recommendedAction: string;
}

export interface LessonData {
  id: string;
  topicId: string;
  title: string;
  durationMinutes: number;
  introduction: string;
  objectives: string[];
  simpleExplanation: string;
  detailedExplanation: string;
  realWorldExample: string;
  codeExample?: {
    language: string;
    code: string;
    caption?: string;
  };
  importantPoints: string[];
  summary: string;
  completed: boolean;
  practiceQuestions: {
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
}

export interface QuizQuestion {
  id: string;
  type: 'mcq' | 'true_false' | 'fill_blank' | 'scenario' | 'conceptual';
  prompt: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: DifficultyLevel;
  topicId: string;
  topicTitle: string;
  skillTested: string;
}

export interface QuizSession {
  quizId: string;
  subjectTitle: string;
  topicTitle: string;
  initialDifficulty: DifficultyLevel;
  questions: QuizQuestion[];
  startedAt: string;
  timeLimitSeconds?: number;
  isMockExam?: boolean;
}

export interface QuizAttemptResult {
  attemptId: string;
  score: number;
  totalQuestions: number;
  accuracy: number;
  timeTakenSeconds: number;
  correctCount: number;
  incorrectCount: number;
  topicsMastered: string[];
  weakTopics: string[];
  suggestedNextStep: string;
  examReadinessScore?: number;
  breakdown: {
    questionId: string;
    prompt: string;
    userAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
    explanation: string;
    difficulty: DifficultyLevel;
    skillTested: string;
  }[];
}

export interface LearningGapItem {
  id: string;
  topicId: string;
  topicTitle: string;
  subjectTitle: string;
  gapIdentified: string;
  evidence: string;
  severity: 'High' | 'Medium' | 'Low';
  recommendedAction: string;
  prerequisiteTopic?: string;
}

export type MistakeCategory =
  | 'Conceptual misunderstanding'
  | 'Calculation error'
  | 'Memory failure'
  | 'Misreading the question'
  | 'Logical reasoning error'
  | 'Careless mistake';

export interface MistakeAnalysisReport {
  categoryCounts: { category: MistakeCategory; count: number; recommendation: string }[];
  repeatedMistakes: { concept: string; occurrences: number; category: MistakeCategory; tip: string }[];
  trendPoints: { date: string; errors: number; accuracy: number }[];
}

export interface RevisionTask {
  id: string;
  topicId: string;
  topicTitle: string;
  subjectTitle: string;
  scheduledFor: string;
  bucket: 'today' | 'upcoming' | 'overdue' | 'completed';
  masteryScore: number;
  retentionScore: number;
  forgettingRisk: 'Low' | 'Medium' | 'High';
  intervalLabel: string;
}

export interface StudySessionItem {
  id: string;
  day: string;
  date: string;
  subjectTitle: string;
  topicTitle: string;
  durationMinutes: number;
  activityType: 'Lesson' | 'Practice Quiz' | 'Revision' | 'Mock Test';
  completed: boolean;
}

export interface StudyPlanData {
  id: string;
  goal: string;
  examDate: string;
  dailyStudyDurationMinutes: number;
  subjects: string[];
  adaptationNote?: string;
  sessions: StudySessionItem[];
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  hint?: string;
}

export interface GeneratedMaterial {
  id: string;
  title: string;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  language: string;
  toolType:
    | 'Topic Explanation'
    | 'Study Notes'
    | 'Flashcards'
    | 'Practice Quiz'
    | 'Chapter Summary'
    | 'Important Questions'
    | 'Practice Exercises';
  content: string;
  savedAt: string;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedAt?: string;
  progress: number;
  target: number;
}

export interface DashboardAnalytics {
  welcomeMessage: string;
  nextStepRecommendation: {
    topicId: string;
    topicTitle: string;
    subjectTitle: string;
    message: string;
    recommendedMinutes: number;
    difficulty: DifficultyLevel;
    reason: string;
  };
  continueLearning?: {
    topicId: string;
    lessonId: string;
    subjectTitle: string;
    topicTitle: string;
    lessonTitle: string;
    progressPercent: number;
  };
  kpis: {
    knowledgeMastery: number;
    learningStreak: number;
    studyTimeMinutes: number;
    dailyGoalMinutes: number;
    topicsCompleted: number;
    totalTopics: number;
    retentionRate: number;
    // learning statistics (from enrollments, lessons and quiz results)
    enrolledCourses?: number;
    completedCourses?: number;
    lessonsCompleted?: number;
    quizzesTaken?: number;
    averageQuizScore?: number;
  };
  courses?: {
    courseId: string;
    title: string;
    status: 'active' | 'completed' | 'dropped';
    completedLessons: number;
    totalLessons: number;
    progressPercentage: number;
  }[];
  recentActivity?: { type: 'lesson' | 'quiz' | 'ai'; title: string; at: string }[];
  recommendedLessons?: {
    lessonId: string;
    courseId: string;
    title: string;
    courseTitle: string;
    masteryScore: number;
    status: MasteryStatus;
    reason: string;
  }[];
  weeklyActivity: { day: string; minutes: number; quizzes: number; masteryDelta: number }[];
  monthlyActivity: { month: string; hours: number; sessions: number }[];
  subjectPerformance: { subject: string; mastery: number; accuracy: number }[];
  masteryDistribution: { status: MasteryStatus; count: number }[];
  quizHistory: { date: string; score: number; topic: string }[];
  retentionTrend: { day: string; estimatedRetention: number }[];
  weakTopics: { topicId: string; title: string; mastery: number; subject: string }[];
  strongTopics: { topicId: string; title: string; mastery: number; subject: string }[];
  upcomingRevisions: RevisionTask[];
  learningInsights: string[];
  learningSpeedLabel: string;
  consistencyScore: number;
}
