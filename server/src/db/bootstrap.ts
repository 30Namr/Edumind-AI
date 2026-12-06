import { env } from '../config/env';
import { seedIfEmpty } from '../seed/autoSeed';
import { getDatabase } from './index';
import { runMigrations } from './migrate';

let ready: Promise<void> | undefined;

/**
 * Gets the database ready for requests: connects, creates/updates the tables (migrations) and, when
 * ADMIN_PASSWORD is set on an empty database, loads the sample curriculum. Runs once per process
 * (and once per warm serverless instance); every later call returns the same finished promise.
 */
export function prepareDatabase(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const db = await getDatabase();
      if (env.autoMigrate) {
        const applied = await runMigrations(db);
        if (applied.length > 0) console.log(`[EduMind DB] Applied migrations: ${applied.join(', ')}`);
      }
      console.log(`[EduMind DB] Connected (${db.kind === 'pg' ? 'PostgreSQL' : 'embedded PostgreSQL'}).`);
      await seedIfEmpty();
    })().catch((err) => {
      ready = undefined; // try again on the next request
      throw err;
    });
  }
  return ready;
}
