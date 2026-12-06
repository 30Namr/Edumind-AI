import { queryOne } from '../db';
import { seedDatabase } from './seed';

let pending: Promise<void> | undefined;

/**
 * First-run convenience for serverless hosting (e.g. Vercel), where there is no shell to run `npm run db:seed`.
 * If ADMIN_PASSWORD is set and the database has no courses yet, the sample curriculum and the admin
 * account are loaded once.
 *  - Does nothing unless ADMIN_PASSWORD is set (8+ chars), so the public default password is never used.
 *  - Does nothing when courses already exist, so it never overwrites or resets anything.
 *  - Runs at most once per warm instance and never throws (a failure just logs and retries later).
 */
export function seedIfEmpty(): Promise<void> {
  pending =
    pending ||
    (async () => {
      const adminPassword = process.env.ADMIN_PASSWORD;
      if (!adminPassword || adminPassword.length < 8) return;
      try {
        const existing = await queryOne<{ n: number }>('select count(*)::int as n from courses');
        if ((existing?.n ?? 0) > 0) return;
        console.log('[EduMind Seed] Empty database detected - loading the curriculum and admin account...');
        await seedDatabase(adminPassword);
        console.log('[EduMind Seed] First-run seeding finished.');
      } catch (err) {
        console.error('[EduMind Seed] Automatic seeding failed (will retry on a later request):', err);
        pending = undefined;
      }
    })();
  return pending;
}
