import app from './app';
import { env } from './config/env';
import { prepareDatabase } from './db/bootstrap';

async function bootstrap() {
  await prepareDatabase();
  app.listen(env.port, () => {
    console.log(`[EduMind API] Server listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[EduMind API] Startup error:', err);
  process.exit(1);
});
