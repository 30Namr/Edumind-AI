# EduMind AI — REST API

Base URL: `/api` on the same domain as the website (e.g. `https://edumind-ai-liart.vercel.app/api`,
`http://localhost:5000/api` for the API server on its own).

* JSON in, JSON out. Every response is `{ "success": true, "data": … }` or
  `{ "success": false, "message": "…" }`.
* **Authentication:** send `Authorization: Bearer <token>`. Tokens come from register / login /
  change-password and are valid for `JWT_EXPIRES_IN` (default 7 days).
* IDs are UUIDs. Dates are ISO-8601 strings.
* `🔒` = needs a token, `🛡` = admin role only.

## Status codes

| Code | Meaning |
| --- | --- |
| 200 / 201 | OK / created |
| 400 | Validation failed — `message` says what to fix |
| 401 | Missing, invalid, expired or revoked token; wrong email/password |
| 403 | Signed in but not allowed (e.g. a learner calling an admin route) |
| 404 | Unknown endpoint, or a record that does not exist **or belongs to someone else** |
| 409 | Duplicate (email already registered) or already done (quiz already submitted) |
| 429 | Rate limit hit (`Too many …`); try again later |
| 500 | Unexpected error — a generic message, never internals |
| 503 | The database is unreachable (the API reports it instead of crashing) |

Rate limits (per IP): 300 requests / 15 min overall; 20 failed sign-ins / 15 min; 15 registrations /
hour; 8 password-reset requests / 15 min.

---

## Health

| Method & path | Description |
| --- | --- |
| `GET /api/health` (also `/health`) | `{"status":"ok","service":"EduMind AI API","database":"up"}` after a real `select 1`. HTTP 503 with `"database":"down"` when PostgreSQL cannot be reached |

## Authentication

| Method & path | Body | Result |
| --- | --- | --- |
| `GET /auth/config` | – | `{ googleClientId }` (a string, or `null` when Google sign-in is off) — the login page uses it to decide whether to show the Google button |
| `POST /auth/register` | `fullName`, `email`, `password` (+ optional `educationLevel`, `classOrSemester`, `preferredSubjects[]`, `learningGoals`) | **201** `{ token, user }`. 400 invalid input, **409** email already registered (case-insensitive) |
| `POST /auth/login` | `email`, `password` | `{ token, user }`. 401 `Invalid email or password.` — identical for unknown email and wrong password |
| `POST /auth/google` | `credential` (Google ID token) | `{ token, user }`. Only when `GOOGLE_CLIENT_ID` is set |
| `POST /auth/logout` 🔒 | – | `{ loggedOut: true }`. **Every token issued so far stops working** (the token version is bumped in the database) |
| `GET /auth/me` 🔒 | – | The signed-in user: `id, fullName, email, role, profileImage, educationLevel, classOrSemester, preferredSubjects, learningGoals, onboardingCompleted, streakDays, totalStudyMinutes, preferences{ preferredLanguage, explanationStyle, dailyStudyGoalMinutes, notificationsEnabled, darkMode }` — never a password or hash |
| `PUT /auth/profile` 🔒 | any of `fullName`, `educationLevel`, `classOrSemester`, `learningGoals`, `preferredSubjects[]`, `profileImage` (https URL / small data-URL / `null`), `preferences{ preferredLanguage, explanationStyle, dailyStudyGoalMinutes (5–600), notificationsEnabled, darkMode }` | The updated user |
| `PUT /auth/password` 🔒 | `currentPassword`, `newPassword` | `{ token, user }` — a fresh token for this device; every other device is signed out |
| `POST /auth/forgot-password` | `email` | Always the same neutral message (never reveals whether the email exists). Emails a one-time link when SMTP is configured |
| `POST /auth/reset-password` | `token` (from the email), `password` | Sets the password and signs out all devices. 400 for an invalid or expired (30 min) link |
| `POST /onboarding/complete` 🔒 | `initialAnswers[{questionId, selectedOption}]`, `preferredSubjects[]`, `learningGoals` | Saves the learner's goals, enrols them in the chosen courses and sets starting mastery |

Password rules (server **and** browser): 8–72 characters, at least one uppercase letter and one number.
Passwords are stored only as bcrypt hashes. Reset tokens are stored only as SHA-256 hashes.

`user` / `data` shape returned by register and login:

```json
{ "token": "<jwt>", "user": { "id": "…", "fullName": "Priya Tester", "email": "priya@example.com", "role": "student", … } }
```

## Courses & lessons

`subjects` and `topics` are older names kept as aliases: **subject = course**, **topic = lesson**.

| Method & path | Description |
| --- | --- |
| `GET /courses` 🔒 (alias `/subjects`) | All courses with `lessonCount`, and for this learner `enrolled`, `status`, `completedLessons`, `progressPercentage` |
| `GET /courses/:id` 🔒 (alias `/subjects/:id`) | One course plus its lessons as a knowledge map (`courses[].modules[].topics[]` with mastery, locked/unlocked, next action) |
| `POST /courses/:id/enroll` 🔒 | **201** — enrol (repeating it is harmless). Returns the enrollment |
| `DELETE /courses/:id/enroll` 🔒 | Leave a course (status becomes `dropped`; progress is kept, and enrolling again re-activates it). 404 if not enrolled |
| `GET /me/enrollments` 🔒 | Enrolled courses with `status`, `completedLessons`, `totalLessons`, `progressPercentage` |
| `GET /topics?subjectId=&search=` 🔒 | Lessons (optionally of one course / matching a search) with the learner's mastery |
| `GET /topics/:id` 🔒 | One lesson as a knowledge-map node |
| `GET /lessons/:id` 🔒 | The full lesson content (introduction, objectives, explanations, code example, key points, practice questions) |
| `POST /lessons/:id/complete` 🔒 | `{ timeSpentMinutes? }` — marks the lesson complete, updates mastery, streak, study time, revision schedule, the course's `learning_progress` row and achievements. Returns `{ completed, courseProgress, … }` |

## Quizzes & exams

| Method & path | Body | Description |
| --- | --- | --- |
| `POST /quizzes/generate` 🔒 | `subjectId`, optional `topicId`, `difficulty`, `questionCount` | **201** `{ quizId, subjectTitle, topicTitle, initialDifficulty, startedAt, questions[] }` — an adaptive quiz stored in the database |
| `POST /quizzes/:id/submit` 🔒 | `answers[{questionId, answer}]`, `timeTakenSeconds` | Grades it, writes a **quiz_results** row, updates mastery / mistakes / revision plan. Returns `{ attemptId, score (correct answers), totalQuestions, accuracy (percent), timeTakenSeconds, correctCount, incorrectCount, topicsMastered, weakTopics, suggestedNextStep, breakdown[] }`. 404 for someone else's quiz, **409** if already submitted |
| `GET /quizzes/history` 🔒 | – | Past quiz results (newest first) |
| `POST /exams/generate` 🔒 / `POST /exams/:id/submit` 🔒 | `subjectId`, `durationMinutes`, `questionCount` | Timed mock exam; submitted like a quiz |

## Dashboard & analytics 🔒

| Method & path | Description |
| --- | --- |
| `GET /analytics/dashboard` | Everything on the dashboard, computed from the database: `welcomeMessage`, `nextStepRecommendation`, `continueLearning`, `kpis` (`knowledgeMastery`, `learningStreak`, `studyTimeMinutes`, `dailyGoalMinutes`, `topicsCompleted`, `retentionRate`, `enrolledCourses`, `completedCourses`, `lessonsCompleted`, `quizzesTaken`, `averageQuizScore`), `courses[]` (progress per enrolled course), `recommendedLessons[]`, `recentActivity[]`, `weakTopics[]`, `strongTopics[]`, `upcomingRevisions[]`, `weeklyActivity[]`, `quizHistory[]`, `subjectPerformance[]`, `masteryDistribution[]`, `learningInsights[]` |
| `GET /analytics/mastery?subjectId=` | The knowledge map |
| `GET /analytics/retention` | Estimated recall per lesson |
| `GET /analytics/gaps` | Learning gaps |
| `GET /analytics/mistakes` | Mistake categories, counts and tips |

## Revision & study planner 🔒

| Method & path | Description |
| --- | --- |
| `GET /revisions` | Due and upcoming revisions |
| `POST /revisions/topic/:topicId/quick-quiz` | A short quiz on one lesson |
| `POST /revisions/:id/complete` · `POST /revisions/:id/reschedule` | Mark done / move (`{ newDate? }`) |
| `GET /study-plans` · `POST /study-plans` | List / create a plan (`goal`, `examDate`, `dailyStudyDurationMinutes`, `subjects[]`) |
| `PATCH /study-plans/:id/sessions/:sessionId` | `{ completed: boolean }` |

## AI study assistant 🔒

Every question and answer is saved to **ai_study_history** for the signed-in learner only. If no AI key is
configured (or the provider fails) the built-in tutor answers instead, and the reply says
`usedFallback: true`; the API never returns a 500 because of an AI outage. API keys stay on the server.

| Method & path | Body | Description |
| --- | --- | --- |
| `POST /ai/tutor` | `message` (≤ 2000 chars), optional `conversationId`, `context{topic}` | `{ conversationId, reply{id, role, content, timestamp}, usedFallback }` |
| `GET /ai/conversations` | – | The latest 15 chats with their messages |
| `GET /ai/history?limit=` | – | Flat list of question/answer rows (newest first, default 50, max 100) |
| `DELETE /ai/conversations/:id` | – | Deletes one of your chats |
| `POST /ai/explain` | `concept`, `topic?`, `subject?`, `mode?` | Short explanation in a chosen style |
| `POST /ai/generate-content` | `subject`, `topic`, `difficulty`, `language`, `toolType` | Content Studio (notes, flashcards, …) |
| `GET /ai/library` · `PUT /ai/library/:id` | `{ content, title }` | Saved Content Studio items |

## Achievements 🔒

`GET /achievements` — the badge catalogue with an `unlocked` flag per badge (badges are awarded automatically, e.g. for the first completed lesson or ten quizzes).

## Admin 🛡

| Method & path | Body |
| --- | --- |
| `GET /admin/overview` | `totalStudents`, `activeStudents` (last 30 days), `totalCourses`, `totalTopics` (= lessons), `totalQuizAttempts`, `averageMastery` |
| `GET /admin/students` | learner list |
| `POST /admin/subjects` | `title`, `description`, `icon`, `category`, `difficultyLevel` — creates a course |
| `DELETE /admin/subjects/:id` | removes a course and (by cascade) its lessons |
| `POST /admin/topics` | `subjectId`, `title`, `prerequisites[]`, `durationMinutes`, `content` — creates a lesson |
| `POST /admin/questions` | `topicId`, `type`, `prompt`, `options[]`, `correctAnswer`, `explanation`, `difficulty`, `skillTested` |

The admin role is read from the **database** on every request, never from the token, so demoting or
deleting an admin takes effect immediately.

## Trying it with curl

```powershell
$base = "http://localhost:5000/api"
$login = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType "application/json" `
  -Body '{"email":"you@example.com","password":"YourPassword1"}'
$token = $login.data.token
Invoke-RestMethod -Uri "$base/analytics/dashboard" -Headers @{ Authorization = "Bearer $token" }
```
