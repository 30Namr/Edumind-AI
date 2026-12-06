import dotenv from 'dotenv';
dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const DEV_JWT_SECRET = 'edumind_dev_jwt_secret_key';
const jwtSecret = process.env.JWT_SECRET || DEV_JWT_SECRET;

// Refuse to boot a production server with a missing or placeholder signing secret.
if (
  nodeEnv === 'production' &&
  (jwtSecret === DEV_JWT_SECRET || /change_me|replace_with/i.test(jwtSecret) || jwtSecret.length < 32)
) {
  throw new Error('JWT_SECRET must be set to a strong random value (32+ chars) in production.');
}

const clientOrigins = (
  process.env.CLIENT_ORIGIN ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:5173')
)
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: Number(process.env.PORT || 5000),

  // PostgreSQL connection string (Supabase: Project Settings -> Database -> Connection string).
  //   postgresql://user:password@host:5432/postgres
  // Leave empty in development to use a zero-install embedded PostgreSQL stored in ./.data
  // (set it to `pglite://memory` for a throw-away in-memory database, e.g. in tests).
  // POSTGRES_URL is what Vercel's Storage integrations (Supabase, Neon) add automatically.
  databaseUrl: process.env.DATABASE_URL || process.env.POSTGRES_URL || '',
  databasePoolMax: Number(process.env.DATABASE_POOL_MAX || 5),
  // "true" forces TLS, "false" disables it; by default TLS is used for every non-localhost host.
  databaseSsl: process.env.DATABASE_SSL || 'auto',
  // Create/upgrade tables on startup (safe to repeat). Turn off if you manage migrations yourself.
  autoMigrate: process.env.AUTO_MIGRATE !== 'false',

  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  openaiApiKey: process.env.OPENAI_API_KEY || '',

  // Public URL(s) of the web app, used for CORS and password-reset links. One address, or several
  // separated by commas (the first is used in emailed links). On Vercel it defaults to the project's
  // production domain, so it only needs setting for a custom domain or a separately hosted API.
  clientOrigin: clientOrigins[0],
  clientOrigins,

  // Password reset
  passwordResetTtlMinutes: Number(process.env.PASSWORD_RESET_TTL_MINUTES || 30),

  // Optional: "Continue with Google". Leave blank to disable.
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',

  // Optional: SMTP delivery for reset emails. Without SMTP_HOST the link is printed to the server console.
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'EduMind AI <no-reply@edumind.ai>',
  },
};
