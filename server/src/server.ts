import app from './app';
import { connectDatabase } from './config/db';
import { env } from './config/env';

async function bootstrap() {
  await connectDatabase();
  app.listen(env.port, () => {
    console.log(`[EduMind API] Server listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[EduMind API] Startup error:', err);
  process.exit(1);
});
