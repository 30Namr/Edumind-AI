import { queryOne } from '../db';
import { ensureAdmin, seedDatabase } from './seed';

let pending: Promise<void> | undefined;

/**
 * First-run convenience for serverless hosting (e.g. Vercel), where there is no shell to run `npm run db:seed`.
 *  - Empty database (no courses): the sample curriculum is loaded. If ADMIN_PASSWORD is set (8+ chars) the
 *    admin account is created with it as well.
 *  - Database that already has courses: nothing is overwritten or reset. If ADMIN_PASSWORD is set and there
 *    is no admin account yet, only that account is created (an existing admin / password is never changed).
 *  - The public default admin password is never used here.
 *  - Runs at most once per warm instance and never throws (a failure just logs and retries later).
 */
export function seedIfEmpty(): Promise<void> {
  pending =
    pending ||
    (async () => {
      const configured = process.env.ADMIN_PASSWORD;
      const adminPassword = configured && configured.length >= 8 ? configured : undefined;
      if (configured && !adminPassword) {
        console.warn('[EduMind Seed] ADMIN_PASSWORD is shorter than 8 characters, so no admin account will be created.');
      }
      try {
        const existing = await queryOne<{ n: number }>('select count(*)::int as n from courses');
        if ((existing?.n ?? 0) === 0) {
          console.log(
            `[EduMind Seed] Empty database detected - loading the curriculum${adminPassword ? ' and the admin account' : ' (no ADMIN_PASSWORD set, so no admin account)'}...`
          );
          await seedDatabase(adminPassword);
          console.log('[EduMind Seed] First-run seeding finished.');
        } else if (adminPassword && (await ensureAdmin(adminPassword))) {
          console.log('[EduMind Seed] Admin account created from ADMIN_PASSWORD.');
        }
      } catch (err) {
        console.error('[EduMind Seed] Automatic seeding failed (will retry on a later request):', err);
        pending = undefined;
      }
    })();
  return pending;
}
