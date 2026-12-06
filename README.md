# EduMind AI — Adaptive Learning Intelligence Platform

### 🌐 Live site: **[server-eugp.vercel.app](https://server-eugp.vercel.app)**

A full-stack adaptive learning platform: a **React + TypeScript + Vite** frontend (`client/`) and a
**Node.js + Express + TypeScript REST API** (`server/`) backed by **PostgreSQL** (Supabase).
Learners register, enrol in courses, complete lessons, take adaptive quizzes, chat with an AI study
assistant and follow their progress on a dashboard — every screen reads and writes the real database.

| Documentation | |
| --- | --- |
| [docs/DATABASE.md](docs/DATABASE.md) | Tables, relationships, Supabase setup, migrations, sample data |
| [docs/API.md](docs/API.md) | Every REST endpoint, request/response, status codes |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Vercel + Supabase deployment, environment variables, checklist |

## Project layout

```
client/               React app (pages, components, services that call the API)
server/src/
  config/             environment variables (env.ts)
  db/                 PostgreSQL connection, migration runner, start-up
  models/             SQL access for users, courses, enrollments, achievements
  services/           business logic (progress, quizzes, adaptive engine, AI, dashboard …)
  controllers/        request handlers
  routes/             URL → controller table
  middleware/         authentication, roles, rate limits, error handler
  utils/              JWT, passwords, validators
  seed/               sample curriculum, admin account, demo learner
  tests/              59 end-to-end tests against a real PostgreSQL engine
database/             SQL migrations + schema.sql
api/index.js          Vercel serverless entry (wraps the Express app)
docs/                 database, API and deployment guides
```

## Quick start (local)

Requires **Node.js 22** (the version Vercel runs; `package.json` pins it).

```powershell
npm run install:all          # install client + server
npm run dev:server           # API on http://localhost:5000
npm run dev:client           # website on http://localhost:5173  (second terminal)
```

With no configuration the API uses an **embedded PostgreSQL** stored in `server/.data/` — it creates the
tables and loads sample courses by itself, so there is nothing else to install. Sign in with the admin
account by setting a password first: `$env:ADMIN_PASSWORD = "choose-one"` before `npm run dev:server`
(admin: `admin@edumind.ai`), or simply register a learner on the website.

**Using your own PostgreSQL / Supabase locally:** copy `server/.env.example` to `server/.env`, paste your
connection string into `DATABASE_URL` and set `JWT_SECRET`. See [docs/DATABASE.md](docs/DATABASE.md).

### Useful commands

| Command | What it does |
| --- | --- |
| `npm run db:migrate` | Create/upgrade the tables (also runs automatically on start-up) |
| `npm run db:seed` | Load 6 sample courses / 11 lessons / questions + the admin account (`ADMIN_PASSWORD`) |
| `npm run db:seed:demo` | Also create `demo@edumind.ai` with realistic activity (demos only) |
| `npm test` | Run the 59 API/database tests |
| `npm run build` | Production build of the client and the server |

## Features (all backed by the database)

- **Accounts:** register, sign in, sign out, forgot / reset password, change password, profile & settings
  (education level, goals, language, daily goal, notifications, avatar), optional Google sign-in.
- **Courses & lessons:** course catalogue, enrol / leave, structured lessons, prerequisites, mark complete.
- **Progress:** per-course progress, mastery and retention per lesson, streaks, study time, achievements.
- **Quizzes & exams:** adaptive quizzes and timed mock exams, results history, mistake analysis, weak topics.
- **Dashboard:** enrolled / completed courses, progress bars, average quiz score, recent activity,
  recommended lessons, weekly study activity, next best step — all computed from the database.
- **AI study assistant:** uses Gemini or OpenAI when a key is configured, otherwise a built-in tutor; every
  question and answer is saved per learner (private) and an AI outage never breaks the app.
- **Planner & revision:** spaced-repetition schedule, study plans, content studio.
- **Admin:** overview, learner list, create/delete courses, add lessons and questions.

## Authentication & security

- Passwords: bcrypt hashes only; 8–72 characters with an uppercase letter and a number (enforced in the
  browser **and** on the server). Same message and timing for unknown email vs wrong password.
- Sessions: signed JWT. **Logout, password change and password reset revoke every issued token** (a per-user
  token version in the database), and roles are read from the database on every request.
- Reset links: 256-bit random, stored only as a SHA-256 hash, single use, 30-minute lifetime. The "forgot
  password" answer never reveals whether an email exists.
- All SQL uses bound parameters. Helmet headers, strict CORS, request-size limit, rate limits on sign-in,
  registration, password reset and the whole API. Errors never expose internals.
- The server refuses to start in production without a strong `JWT_SECRET`. No secrets are stored in the
  repository — see `.env.example`.
- The browser keeps the session token in `localStorage`; for stricter hardening move it to an `HttpOnly` cookie.

### Optional settings

- **Password-reset email:** set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`. Without SMTP
  the reset link is printed in the server console in development and not sent in production.
- **Google sign-in:** create an OAuth 2.0 *Web* client, add your site to *Authorised JavaScript origins*, set
  `GOOGLE_CLIENT_ID`. Until then the Google button is hidden.
- **AI assistant:** set `GEMINI_API_KEY` or `OPENAI_API_KEY` (server side only; never sent to the browser).

## Responsive design

Laptops use a two-column auth layout that fits the window height; tablets stack it; phones show the card
only (the hero is hidden on landscape phones). App pages use a sidebar from 1024 px and a slide-in drawer
below. Entrance animations never hide content and respect `prefers-reduced-motion`. Custom Tailwind screens
(`short`, `roomy`) live in `client/tailwind.config.ts` — **restart Vite after editing it**.

Design tokens: `client/tailwind.config.ts` (`brand`, `ink`, `mist`, `mint` palettes, Plus Jakarta Sans) and
`client/src/index.css`; auth UI in `client/src/components/auth/` and `client/src/pages/auth/`.

## Deploying

See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**. In short: create a Supabase project, copy its pooler connection
string (or add the database from Vercel's Storage tab), set `JWT_SECRET` (and optionally `ADMIN_PASSWORD`) as
sensitive Vercel environment variables, and deploy. The API creates the tables and loads the sample courses on
first start.

## Troubleshooting

- **"An Application Control policy has blocked this file" (Windows):** Smart App Control can block Rollup's
  native binary; `client/package.json` maps `rollup` to the WebAssembly build via `overrides`.
- **The site says "The service is temporarily unavailable":** the API can't reach the database — check
  `DATABASE_URL` (see the troubleshooting table in the deployment guide).
- **Reset the local database:** stop the API and delete `server/.data/`.
