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

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: Number(process.env.PORT || 5000),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/edumind_ai',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  // Public URL of the web app (used for CORS and password-reset links). On Vercel it defaults to the
  // project's production domain, so it only needs setting for a custom domain.
  clientOrigin:
    process.env.CLIENT_ORIGIN ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : 'http://localhost:5173'),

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
