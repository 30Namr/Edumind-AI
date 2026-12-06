import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { queryOne } from './db';
import apiRoutes from './routes';
import { errorHandler } from './middleware/error.middleware';
import { asyncHandler } from './utils/asyncHandler';

const app = express();

// Behind a reverse proxy (Vercel, nginx, ...) the real visitor IP arrives in X-Forwarded-For.
// Without this, every visitor would share the proxy's IP and one rate-limit bucket.
app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: env.clientOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
if (env.nodeEnv !== 'test') app.use(morgan('dev'));
app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
  })
);

// Health check that really talks to the database (used by uptime monitors and the test suite).
const health = asyncHandler(async (_req, res) => {
  try {
    await queryOne('select 1 as ok');
    res.json({ status: 'ok', service: 'EduMind AI API', database: 'up' });
  } catch {
    res.status(503).json({ status: 'degraded', service: 'EduMind AI API', database: 'down' });
  }
});
app.get('/health', health);
app.get('/api/health', health);

app.use('/api', apiRoutes);
app.use('/api', (_req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint not found.' });
});
app.use(errorHandler);

export default app;
