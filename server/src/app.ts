import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import apiRoutes from './routes';
import { errorHandler } from './middleware/error.middleware';

const app = express();

// Behind a reverse proxy (Vercel, nginx, ...) the real visitor IP arrives in X-Forwarded-For.
// Without this, every visitor would share the proxy's IP and one rate-limit bucket.
app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: env.clientOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));
app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
  })
);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'EduMind AI API' });
});

app.use('/api', apiRoutes);
app.use(errorHandler);

export default app;
