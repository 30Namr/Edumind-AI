# EduMind AI — Deployment guide

The recommended production setup is **one Vercel project** (React site + the Express API as a serverless
function under `/api`) talking to a **Supabase PostgreSQL** database. Because the site and the API share a
domain there is no CORS to configure and no `localhost` anywhere.

```
Browser ──► Vercel (static React app  +  /api → api/index.js → Express) ──► Supabase PostgreSQL
```

> **Secrets never go into GitHub.** The database password, `JWT_SECRET` and API keys live only in
> Vercel's environment variables (and your local, git-ignored `server/.env`). The repository contains
> only `*.env.example` files with empty placeholders.

## 1. Create the database

### Easiest: add it from inside Vercel (nothing to copy or paste)

In your Vercel project open **Storage → Create / Connect Database → Supabase** (or **Neon**), accept the
defaults and connect it to the project for *Production*. Vercel creates the database and adds its connection
string to the project as `POSTGRES_URL` automatically — the API reads `DATABASE_URL` first and falls back to
`POSTGRES_URL`, and it removes the `sslmode` / `supa` options those URLs carry. Then continue with step 2
below (you still add `JWT_SECRET` and `ADMIN_PASSWORD` yourself).

### Or: Supabase directly

1. <https://supabase.com> → **New project** → pick a region near your users and a strong database password.
2. **Project Settings → Database → Connection string → Transaction pooler** (port `6543`). Copy it and
   replace `[YOUR-PASSWORD]` with your password (percent-encode special characters, e.g. `@` → `%40`).
3. You do **not** need to create tables by hand — the API creates them on first start. (Prefer to do it
   yourself? Paste `database/schema.sql` into Supabase's SQL Editor.) Details: [DATABASE.md](DATABASE.md).

## 2. Deploy on Vercel

1. Push the repository to GitHub, then in Vercel choose **Add New → Project → Import** it. No build
   settings are needed — `vercel.json` contains them (install both packages, build the API, build the site,
   serve `client/dist`, route `/api/*` to `api/index.js`).
2. Under **Settings → Environment Variables** add (tick *Production*, and *Preview* if you use previews;
   mark every secret **Sensitive**):

   | Name | Value | Required |
   | --- | --- | --- |
   | `DATABASE_URL` | the Supabase pooler connection string (not needed if the Vercel Storage integration added `POSTGRES_URL`) | **yes**, one of the two |
   | `JWT_SECRET` | 48+ random characters — `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` | **yes** (the API refuses to start without a strong one) |
   | `ADMIN_PASSWORD` | 8+ characters of your choice — becomes the password of `admin@edumind.ai` | optional (the sample courses load without it; set it when you want the admin account — it is created only if none exists) |
   | `GEMINI_API_KEY` or `OPENAI_API_KEY` | key for the AI study assistant | optional (without one the built-in tutor answers) |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | mail server for password-reset emails | optional (without it no reset email is sent in production) |
   | `GOOGLE_CLIENT_ID` | enables "Continue with Google" | optional |
   | `CLIENT_ORIGIN` | your custom domain(s), comma-separated, e.g. `https://learn.example.com` | only for a custom domain |
   | `DATABASE_POOL_MAX` | e.g. `1` – `3` | optional (default 5) |

3. **Deploy.** The first request to the API connects to the database, creates the tables and — because
   the `courses` table is empty — loads the sample curriculum, and the admin account too when `ADMIN_PASSWORD`
   is set. It never overwrites a database that already has courses. Redeploy after changing variables.
4. **Verify** (replace the domain):

   ```powershell
   Invoke-RestMethod https://YOUR-SITE.vercel.app/api/health
   # status: ok   service: EduMind AI API   database: up
   ```

   Then open the site, register, and check the dashboard, a lesson, a quiz and the AI assistant.
   In Supabase → **Table Editor** you should see the new user in `users` and `user_profiles`.

### Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| The site says "The service is temporarily unavailable" | The API could not reach the database. Check `DATABASE_URL` (password, port `6543`, no spaces) and the Vercel function logs (**Deployments → Functions / Logs**: `[EduMind API] Database is not ready: …`) |
| `/api/health` → 503 `database: down` | Same as above; Supabase project paused (free projects pause after inactivity — resume it in the dashboard) |
| 500 on every API call right after deploy | `JWT_SECRET` missing or shorter than 32 characters |
| No courses after deploy | The first request could not seed (see the function logs for `[EduMind Seed]`). Redeploy, or run `npm run db:seed` locally against the same `DATABASE_URL` |
| `password authentication failed` | Wrong database password in the connection string |
| `too many connections` | Use the **pooler** string (port 6543) and lower `DATABASE_POOL_MAX` |
| No password-reset email | `SMTP_*` not set (links are deliberately never written to production logs) |

## 3. Hosting the API somewhere else (optional)

Any Node 22 host works (Render, Railway, Fly.io, a VPS). The API is a normal Express server:

```powershell
npm --prefix server install
npm --prefix server run build        # compiles to server/dist
npm --prefix server run start        # node dist/server.js  (listens on $PORT, default 5000)
```

Set `DATABASE_URL`, `JWT_SECRET`, `NODE_ENV=production` and `CLIENT_ORIGIN=https://your-site` there. Build
the frontend with `VITE_API_BASE_URL=https://your-api-host/api` so it calls that host. Direct (port 5432)
connection strings are fine on a long-running server. Health check path: `/health`.

## 4. Production checklist

- [ ] `JWT_SECRET` is a unique random value of 48+ characters, set only in Vercel.
- [ ] `ADMIN_PASSWORD` is not `Admin@123`; sign in as `admin@edumind.ai` and keep that password private.
- [ ] `DATABASE_URL` uses the pooler and lives only in Vercel's encrypted variables.
- [ ] `git log -p` shows no `.env` file ever committed (`.gitignore` blocks `.env*` except `.env.example`).
- [ ] Supabase **Database → Backups** enabled (paid plans) or a scheduled `pg_dump`.
- [ ] SMTP configured, so learners can reset passwords.
- [ ] If the API key of an AI provider or the database password was ever pasted anywhere public, rotate it.

## 5. Security notes

- Passwords: bcrypt hashes only. Reset tokens: random, single-use, stored as SHA-256, 30-minute lifetime.
- Sessions: signed JWT, **revocable** — logout, password change and reset bump a per-user token version in the
  database, so older tokens stop working immediately. Roles are read from the database on every request.
- SQL: every query uses bound parameters (`$1, $2 …`); no string-built SQL.
- Rate limits protect sign-in, registration, password reset and the whole API (per IP, per instance — on a
  serverless host each warm instance keeps its own counters, so the limits are looser than on a single server).
- Helmet security headers, strict CORS (only your site's origin), 1 MB body limit, no stack traces in responses.
- The session token is kept in the browser's `localStorage` (as in the original app). For stricter hardening
  move it to an `HttpOnly` cookie.
