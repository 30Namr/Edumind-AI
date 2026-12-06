-- =====================================================================
-- EduMind AI - complete database schema (generated, do not edit by hand)
--
-- This is every file in database/migrations joined in order. Paste it into the
-- Supabase SQL editor (or run it with psql) to create all tables in one go.
-- Regenerate with:  node database/build-schema.js
-- =====================================================================

-- =====================================================================
-- EduMind AI — PostgreSQL schema (works on Supabase and any PostgreSQL 13+)
-- Migration 001: initial schema
--
-- Layout
--   Core tables (the 8 you asked for) .... users, user_profiles, courses, lessons,
--                                          enrollments, quiz_results, learning_progress,
--                                          ai_study_history
--   Supporting tables (keep every existing feature working) ...
--                                          lesson_prerequisites, lesson_progress, questions,
--                                          quizzes, quiz_questions, learning_mistakes,
--                                          revision_schedule, study_plans, study_plan_sessions,
--                                          study_sessions, generated_content, achievements
--
-- Conventions: uuid primary keys (gen_random_uuid() is built in), snake_case names,
-- timestamptz for times, ON DELETE CASCADE from users/courses to their dependent rows.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. users — who can sign in
-- ---------------------------------------------------------------------
create table users (
  id            uuid primary key default gen_random_uuid(),
  full_name     text not null,
  email         text not null,                       -- always stored lower-case
  password_hash text not null,                       -- bcrypt hash, never the password
  role          text not null default 'student',
  created_at    timestamptz not null default now(),
  -- supporting columns (sign-in providers, password reset, session revocation)
  auth_provider           text not null default 'local',
  google_id               text,
  reset_token_hash        text,                      -- SHA-256 of the emailed reset token
  reset_token_expires_at  timestamptz,
  token_version           integer not null default 0, -- bump to invalidate every issued JWT
  updated_at    timestamptz not null default now(),

  constraint users_role_check          check (role in ('student', 'admin')),
  constraint users_auth_provider_check check (auth_provider in ('local', 'google')),
  constraint users_full_name_check     check (char_length(btrim(full_name)) between 2 and 80),
  constraint users_email_check         check (email = lower(email) and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
);
create unique index users_email_key      on users (email);
create unique index users_google_id_key  on users (google_id) where google_id is not null;
create index        users_reset_token_idx on users (reset_token_hash) where reset_token_hash is not null;

-- ---------------------------------------------------------------------
-- 2. user_profiles — one profile row per user (settings live here too)
-- ---------------------------------------------------------------------
create table user_profiles (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null unique references users (id) on delete cascade,
  profile_image      text,                            -- URL (or data URL) of the avatar
  education_level    text not null default 'Undergraduate',
  learning_goal      text not null default '',
  preferred_language text not null default 'English',
  -- supporting columns (onboarding, settings, study statistics)
  class_or_semester        text    not null default 'Semester 1',
  preferred_subjects       text[]  not null default '{}',
  explanation_style        text    not null default 'simple_english',
  daily_study_goal_minutes integer not null default 45,
  notifications_enabled    boolean not null default true,
  dark_mode                boolean not null default false,
  onboarding_completed     boolean not null default false,
  streak_days              integer not null default 1,
  last_active_date         date,
  total_study_minutes      integer not null default 0,
  updated_at               timestamptz not null default now(),

  constraint user_profiles_goal_minutes_check check (daily_study_goal_minutes between 5 and 600),
  constraint user_profiles_streak_check       check (streak_days >= 0),
  constraint user_profiles_minutes_check      check (total_study_minutes >= 0)
);

-- ---------------------------------------------------------------------
-- 3. courses — a subject learners can study (JavaScript, Python, ...)
-- ---------------------------------------------------------------------
create table courses (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  description      text not null default '',
  category         text not null default 'General',
  difficulty_level text not null default 'Beginner',
  created_at       timestamptz not null default now(),
  -- supporting columns
  slug             text not null,
  icon             text not null default 'BookOpen',
  sort_order       integer not null default 0,        -- display order in the catalogue (lowest first)

  constraint courses_difficulty_check check (difficulty_level in ('Beginner', 'Intermediate', 'Advanced'))
);
create unique index courses_title_key on courses (lower(title));
create unique index courses_slug_key  on courses (slug);
create index        courses_category_idx on courses (category);

-- ---------------------------------------------------------------------
-- 4. lessons — one learning unit inside a course
--    `content` holds the structured lesson (introduction, objectives,
--    explanations, code example, key points, summary, practice questions).
-- ---------------------------------------------------------------------
create table lessons (
  id            uuid primary key default gen_random_uuid(),
  course_id     uuid not null references courses (id) on delete cascade,
  title         text not null,
  content       jsonb not null default '{}'::jsonb,
  lesson_order  integer not null,
  -- supporting columns
  duration_minutes integer not null default 15,
  created_at       timestamptz not null default now(),

  constraint lessons_order_check    check (lesson_order > 0),
  constraint lessons_duration_check check (duration_minutes between 1 and 600)
);
create unique index lessons_course_order_key on lessons (course_id, lesson_order);
create unique index lessons_course_title_key on lessons (course_id, lower(title));

-- A lesson can require other lessons first (drives the knowledge map "locked" state).
create table lesson_prerequisites (
  lesson_id       uuid not null references lessons (id) on delete cascade,
  prerequisite_id uuid not null references lessons (id) on delete cascade,
  primary key (lesson_id, prerequisite_id),
  constraint lesson_prerequisites_self_check check (lesson_id <> prerequisite_id)
);
create index lesson_prerequisites_prereq_idx on lesson_prerequisites (prerequisite_id);

-- ---------------------------------------------------------------------
-- 5. enrollments — which learner studies which course
-- ---------------------------------------------------------------------
create table enrollments (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references users (id)   on delete cascade,
  course_id       uuid not null references courses (id) on delete cascade,
  enrollment_date timestamptz not null default now(),
  status          text not null default 'active',

  constraint enrollments_status_check check (status in ('active', 'completed', 'dropped')),
  constraint enrollments_user_course_key unique (user_id, course_id)
);
create index enrollments_course_idx on enrollments (course_id);

-- ---------------------------------------------------------------------
-- 6. quizzes + questions (supporting) and quiz_results (core)
-- ---------------------------------------------------------------------
create table questions (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references courses (id) on delete cascade,
  lesson_id   uuid not null references lessons (id) on delete cascade,
  type        text not null default 'mcq',
  prompt      text not null,
  options     jsonb not null default '[]'::jsonb,     -- array of answer strings
  correct_answer text not null,
  explanation text not null,
  difficulty  text not null default 'Beginner',
  skill_tested text not null default 'Core Concept',
  mistake_category text not null default 'Conceptual misunderstanding',
  created_at  timestamptz not null default now(),

  constraint questions_type_check       check (type in ('mcq', 'true_false', 'fill_blank', 'scenario', 'conceptual')),
  constraint questions_difficulty_check check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  constraint questions_category_check   check (mistake_category in (
    'Conceptual misunderstanding', 'Calculation error', 'Memory failure',
    'Misreading the question', 'Logical reasoning error', 'Careless mistake'))
);
create index        questions_course_idx on questions (course_id);
create index        questions_lesson_idx on questions (lesson_id);
create unique index questions_lesson_prompt_key on questions (lesson_id, md5(prompt));

-- A generated quiz / mock exam for one learner.
create table quizzes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users (id) on delete cascade,
  course_id  uuid references courses (id) on delete set null,
  lesson_id  uuid references lessons (id) on delete set null,
  difficulty text not null default 'Intermediate',
  is_mock_exam boolean not null default false,
  time_limit_seconds integer,
  created_at timestamptz not null default now(),

  constraint quizzes_difficulty_check check (difficulty in ('Beginner', 'Intermediate', 'Advanced'))
);
create index quizzes_user_idx on quizzes (user_id);

create table quiz_questions (
  quiz_id     uuid not null references quizzes (id)   on delete cascade,
  question_id uuid not null references questions (id) on delete cascade,
  position    integer not null default 0,
  primary key (quiz_id, question_id)
);

create table quiz_results (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references users (id) on delete cascade,
  course_id       uuid references courses (id) on delete set null,   -- null for mixed-course quizzes
  total_questions integer not null,
  correct_answers integer not null,
  score           integer not null,                                   -- percentage 0-100
  completed_at    timestamptz not null default now(),
  -- supporting columns
  quiz_id            uuid references quizzes (id) on delete set null,
  lesson_id          uuid references lessons (id) on delete set null,
  time_taken_seconds integer not null default 0,
  is_mock_exam       boolean not null default false,
  answers            jsonb not null default '[]'::jsonb,

  constraint quiz_results_total_check   check (total_questions > 0),
  constraint quiz_results_correct_check check (correct_answers between 0 and total_questions),
  constraint quiz_results_score_check   check (score between 0 and 100)
);
create index quiz_results_user_idx   on quiz_results (user_id, completed_at desc);
create index quiz_results_course_idx on quiz_results (course_id);

-- ---------------------------------------------------------------------
-- 7. lesson_progress (per learner + lesson) and learning_progress (per learner + course)
-- ---------------------------------------------------------------------
create table lesson_progress (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references users (id)   on delete cascade,
  lesson_id      uuid not null references lessons (id) on delete cascade,
  course_id      uuid not null references courses (id) on delete cascade,
  mastery_score    integer not null default 0,
  retention_score  integer not null default 100,
  completed        boolean not null default false,
  completed_at     timestamptz,
  attempts_count   integer not null default 0,
  revision_count   integer not null default 0,
  last_studied_at  timestamptz,
  last_revised_at  timestamptz,
  next_revision_at timestamptz,
  weak_concepts    text[] not null default '{}',
  updated_at       timestamptz not null default now(),

  constraint lesson_progress_user_lesson_key unique (user_id, lesson_id),
  constraint lesson_progress_mastery_check   check (mastery_score between 0 and 100),
  constraint lesson_progress_retention_check check (retention_score between 0 and 100)
);
create index lesson_progress_user_course_idx on lesson_progress (user_id, course_id);

create table learning_progress (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references users (id)   on delete cascade,
  course_id           uuid not null references courses (id) on delete cascade,
  completed_lessons   integer not null default 0,
  total_lessons       integer not null default 0,
  progress_percentage integer not null default 0,
  updated_at          timestamptz not null default now(),

  constraint learning_progress_user_course_key unique (user_id, course_id),
  constraint learning_progress_counts_check    check (completed_lessons >= 0 and total_lessons >= 0 and completed_lessons <= total_lessons),
  constraint learning_progress_percent_check   check (progress_percentage between 0 and 100)
);
create index learning_progress_course_idx on learning_progress (course_id);

-- ---------------------------------------------------------------------
-- 8. ai_study_history — every question a learner asked the AI + the answer
--    (rows that share a conversation_id form one chat)
-- ---------------------------------------------------------------------
create table ai_study_history (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users (id) on delete cascade,
  question   text not null,
  answer     text not null,
  created_at timestamptz not null default now(),
  -- supporting columns
  conversation_id uuid not null default gen_random_uuid(),
  used_fallback   boolean not null default false
);
create index ai_study_history_user_idx         on ai_study_history (user_id, created_at desc);
create index ai_study_history_conversation_idx on ai_study_history (conversation_id);

-- ---------------------------------------------------------------------
-- Supporting tables for the adaptive features
-- ---------------------------------------------------------------------
create table learning_mistakes (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references users (id)     on delete cascade,
  lesson_id      uuid not null references lessons (id)   on delete cascade,
  question_id    uuid not null references questions (id) on delete cascade,
  concept        text not null,
  category       text not null default 'Conceptual misunderstanding',
  user_answer    text not null default '',
  correct_answer text not null,
  created_at     timestamptz not null default now(),

  constraint learning_mistakes_category_check check (category in (
    'Conceptual misunderstanding', 'Calculation error', 'Memory failure',
    'Misreading the question', 'Logical reasoning error', 'Careless mistake'))
);
create index learning_mistakes_user_idx on learning_mistakes (user_id, created_at desc);

create table revision_schedule (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references users (id)   on delete cascade,
  lesson_id      uuid not null references lessons (id) on delete cascade,
  course_id      uuid not null references courses (id) on delete cascade,
  scheduled_for  timestamptz not null,
  completed      boolean not null default false,
  completed_at   timestamptz,
  interval_label text not null default '1-day spaced interval',
  created_at     timestamptz not null default now()
);
create index revision_schedule_user_idx on revision_schedule (user_id, scheduled_for);
-- at most one open (not yet completed) revision per learner and lesson
create unique index revision_schedule_open_key on revision_schedule (user_id, lesson_id) where completed = false;

create table study_plans (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users (id) on delete cascade,
  goal         text not null,
  exam_date    text not null,
  daily_study_duration_minutes integer not null default 45,
  subjects     text[] not null default '{}',
  adaptation_note text not null default '',
  created_at   timestamptz not null default now(),

  constraint study_plans_duration_check check (daily_study_duration_minutes between 5 and 600)
);
create index study_plans_user_idx on study_plans (user_id, created_at desc);

create table study_plan_sessions (
  id           uuid primary key default gen_random_uuid(),
  plan_id      uuid not null references study_plans (id) on delete cascade,
  position     integer not null default 0,
  day          text not null,
  session_date text not null,
  subject_title text not null,
  topic_title   text not null,
  duration_minutes integer not null default 45,
  activity_type text not null default 'Lesson',
  completed     boolean not null default false,

  constraint study_plan_sessions_activity_check check (activity_type in ('Lesson', 'Practice Quiz', 'Revision', 'Mock Test'))
);
create index study_plan_sessions_plan_idx on study_plan_sessions (plan_id, position);

create table study_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users (id) on delete cascade,
  lesson_id    uuid references lessons (id) on delete set null,
  activity_type text not null default 'lesson',
  duration_minutes integer not null,
  date_key     date not null default current_date,
  created_at   timestamptz not null default now(),

  constraint study_sessions_activity_check check (activity_type in ('lesson', 'quiz', 'revision', 'tutor')),
  constraint study_sessions_duration_check check (duration_minutes >= 1)
);
create index study_sessions_user_date_idx on study_sessions (user_id, date_key);

create table generated_content (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users (id) on delete cascade,
  title      text not null,
  subject    text not null,
  topic      text not null,
  difficulty text not null default 'Intermediate',
  language   text not null default 'English',
  tool_type  text not null,
  content    text not null,
  created_at timestamptz not null default now(),

  constraint generated_content_difficulty_check check (difficulty in ('Beginner', 'Intermediate', 'Advanced'))
);
create index generated_content_user_idx on generated_content (user_id, created_at desc);

create table achievements (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users (id) on delete cascade,
  code        text not null,
  title       text not null,
  description text not null,
  unlocked_at timestamptz not null default now(),

  constraint achievements_user_code_key unique (user_id, code)
);
