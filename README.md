# EduMind AI — Adaptive Learning Intelligence Platform

### 🌐 Live demo: **[edumind-ai-liart.vercel.app](https://edumind-ai-liart.vercel.app)**

Hosted on Vercel (React app + serverless API). See [Deploying to Vercel](#deploying-to-vercel) to run your own copy.

Full-stack adaptive learning platform with a React + TypeScript + Vite frontend (`client/`) and a Node.js + Express + MongoDB + Mongoose backend (`server/`) featuring a rule-based Adaptive Learning Engine and AI Tutor/Content Generator with automatic fallback.

## Quick Start

Requires Node.js 18+ and a running MongoDB (default `mongodb://127.0.0.1:27017`).

1. **Install dependencies**
   ```bash
   npm run install:all
   ```
2. **Configure environment**
   - Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`, `JWT_SECRET`, and optionally `GEMINI_API_KEY` or `OPENAI_API_KEY`.
   - Copy `client/.env.example` to `client/.env` (optional — the dev server proxies `/api` to port 5000 by default).
3. **Seed sample subjects, courses, lessons, and questions**
   ```bash
   npm run seed
   ```
   The seed creates an admin account: `admin@edumind.ai` / `Admin@123` (change it before any real deployment).
4. **Run backend and frontend** (two terminals)
   ```bash
   npm run dev:server
   npm run dev:client
   ```
   Open http://localhost:5173.

## Authentication

Premium split-screen sign-in experience (teal/turquoise design system) wired to the real backend and database.

| Screen | Route | Notes |
| --- | --- | --- |
| Sign in | `/login` | Email + password, show/hide password, inline validation, Google button |
| Create account | `/register` | Name, email, password, confirm password, live strength meter. An optional, collapsed "Personalize your learning profile" section keeps the original education level / semester / subjects / goals fields |
| Forgot password | `/forgot-password` | Always shows the same confirmation, so it never reveals whether an email is registered |
| Reset password | `/reset-password?token=…` | One-time link; the token is removed from the address bar on load |

**Behaviour**

- Signed-out visitors are sent to `/login` and returned to the page they asked for after signing in (`?redirect=` accepts only known in-app paths).
- After sign-in: new learners go to onboarding, admins to `/admin`, everyone else to their dashboard. Signed-in users opening `/login` or `/register` are redirected on.
- An expired or tampered token is detected on any API call: the session is cleared, a "Session expired" notice appears and the user lands on sign-in. Signing out in one browser tab signs out the others.
- Success and error notifications appear as toasts; form problems are shown inline and announced to screen readers.

**API** (all under `/api/auth`)

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/register` | Create account, returns `{ token, user }` |
| POST | `/login` | Email + password sign-in |
| POST | `/google` | Sign in with a Google ID token (only when `GOOGLE_CLIENT_ID` is set) |
| POST | `/forgot-password` | Create a reset token and email the link |
| POST | `/reset-password` | Set a new password using the emailed token |
| GET | `/config` | Public settings for the login screen (Google client ID) |
| GET | `/me` | Current user (requires `Authorization: Bearer <token>`) |

**Security**

- Passwords hashed with bcrypt; the same rules (8–72 chars, one uppercase letter, one number) are enforced on the client and the server.
- Login takes the same time for unknown emails and wrong passwords, and returns the same message for both.
- Reset tokens are 256-bit random values, stored only as a SHA-256 hash, single-use, and expire after `PASSWORD_RESET_TTL_MINUTES` (default 30).
- Rate limits on sign-in, registration and password-reset endpoints on top of the global API limit.
- Request bodies are type-checked (blocks NoSQL operator injection); unexpected server errors never leak internals.
- The server refuses to start in production with a missing or placeholder `JWT_SECRET`.
- The session token is kept in `localStorage` (as before). For stricter hardening, move it to an `HttpOnly` cookie.
- Known limitation: tokens are stateless, so a password reset does not revoke a token that was already issued; it expires on its own (`JWT_EXPIRES_IN`).

### Password reset emails

Without SMTP settings the reset link is **printed in the server console** instead of being emailed — enough for local development. To send real email, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM` in `server/.env`.

### Google sign-in (optional)

1. Create an OAuth 2.0 **Web application** client in Google Cloud Console and add `http://localhost:5173` (and your production origin) to *Authorised JavaScript origins*.
2. Set `GOOGLE_CLIENT_ID=<your client id>` in `server/.env` and restart the server.

The client reads the ID from `/api/auth/config`, so nothing needs configuring on the frontend. Until it is set, the "Continue with Google" button and its "or" divider are **hidden** (users never see a button that can't work); they appear automatically once `GOOGLE_CLIENT_ID` is set. The server verifies the ID token's audience, issuer and verified-email flag, and links to an existing account with the same verified email.

### Login tabs

"Email Login" and "Password Login" both authenticate with email + password (the only credential type the backend supports); switching tabs just moves focus to the matching field.

## Responsive behaviour

- **Laptops/desktops (≥1024px):** the auth screens are a two-column layout that fits the window height. The hero text scales with the screen, the illustration fills the space that's left, and on short screens (≤840px tall, e.g. 1366×768) the card tightens so the whole sign-in form is visible without scrolling. Register is a longer form and scrolls on very short screens.
- **Tablets (640–1023px):** hero text above the card, single column.
- **Phones:** card only, with compact spacing; on landscape phones the hero is hidden so the form shows immediately. Touch targets are at least 44px.
- The app pages (dashboard, workspace, tutor, …) use a sidebar from 1024px up and a slide-in drawer below it.
- Entrance animations only move elements into place and never hide them, so the UI stays visible even where animation frames are throttled (background tabs, embedded previews).
- Custom Tailwind screens (`short`, `roomy`) live in `client/tailwind.config.ts`. **Restart the Vite dev server after editing that file.**

## Design system

Tokens live in `client/tailwind.config.ts` (`brand`, `ink`, `mist`, `mint` palettes, `font-display` = Plus Jakarta Sans, `shadow-glass`/`shadow-teal`, float/sway/twinkle animations) and `client/src/index.css` (`:root` variables, `.auth-*` helpers). Auth UI components are in `client/src/components/auth/`; screens in `client/src/pages/auth/`. Animations respect `prefers-reduced-motion`.

## Building

```bash
npm run build
```

## Troubleshooting

- **"An Application Control policy has blocked this file" when starting Vite (Windows):** policies such as Smart App Control can block Rollup's unsigned native binary. `client/package.json` therefore maps `rollup` to the official WebAssembly build (`@rollup/wasm-node`) via `overrides`. Builds work the same, only slightly slower. Remove the override if your machine allows the native binary.

## Deploying to Vercel

The repo deploys as **one Vercel project**: the React app is served as static files and the Express API runs as a serverless function under `/api` (`api/index.js`, configured by `vercel.json`).

1. **Database:** Vercel can't reach `localhost`, so create a cloud MongoDB (e.g. a free MongoDB Atlas cluster), add a database user, allow network access from `0.0.0.0/0` (Vercel's IPs change), and copy the `mongodb+srv://…` connection string.
2. **Environment variables** (Project → Settings → Environment Variables, mark secrets as *Sensitive*):
   - `MONGODB_URI` — your Atlas connection string (required)
   - `JWT_SECRET` — a long random string, 32+ characters (required in production; the server refuses to start without it)
   - Optional: `GOOGLE_CLIENT_ID`, `SMTP_*` (password-reset emails), `GEMINI_API_KEY` / `OPENAI_API_KEY`, `CLIENT_ORIGIN` (only for a custom domain)
3. **Deploy:** `npx vercel deploy --prod` (or import the GitHub repo in the Vercel dashboard — no build settings are needed, `vercel.json` has them). Redeploy after changing environment variables.
   **No shell needed:** if `ADMIN_PASSWORD` (8+ characters) is set as an environment variable on Vercel, the API loads the curriculum and creates `admin@edumind.ai` by itself the first time it connects to an **empty** database. It never runs without that variable, never overwrites existing data, and never uses the public default password. So the minimum setup is just `MONGODB_URI`, `JWT_SECRET` and `ADMIN_PASSWORD` in the Vercel dashboard, then a redeploy.

   **Shortcut (Windows):** `.\scripts\setup-production.ps1` does steps 2 (the `MONGODB_URI` part), 3 and 4 for you: it asks for your connection string and an admin password in hidden prompts, seeds the database, stores the string in Vercel as a sensitive variable and redeploys. (It targets the Vercel team named at the top of the script — edit `$scope` for your own.)

4. **Seed the database once** from your own machine, choosing your own admin password so the public default is never used:
   ```powershell
   $env:MONGODB_URI = "<your Atlas connection string>"
   $env:ADMIN_PASSWORD = "<a strong password>"
   npm run seed
   ```
   Sign in at your site as `admin@edumind.ai` with that password.

Notes: without `SMTP_*` set, password-reset emails are not sent in production (and reset links are never written to logs). Rate-limit counters are kept per serverless instance, so they are looser than on a single server.
