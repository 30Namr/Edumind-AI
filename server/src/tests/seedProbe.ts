/**
 * Helper for the "first-run seeding" tests (not a test itself: the file name does not end in .test.ts).
 * Starts the real start-up path against the database in DATABASE_URL, tries to register the reserved admin
 * address, and prints one line of JSON for the test to read.
 */
import app from '../app';
import { closeDatabase, queryOne } from '../db';
import { prepareDatabase } from '../db/bootstrap';

(async () => {
  await prepareDatabase();
  const counts = await queryOne<{ courses: number; lessons: number; admins: number }>(
    "select (select count(*)::int from courses) as courses, (select count(*)::int from lessons) as lessons, (select count(*)::int from users where role = 'admin') as admins"
  );

  const server = app.listen(0);
  const port = (server.address() as { port: number }).port;
  const res = await fetch(`http://127.0.0.1:${port}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'Pretend Admin', email: 'ADMIN@edumind.ai', password: 'Passw0rd!xyz' }),
  });
  server.closeAllConnections();
  server.close();

  console.log('RESULT ' + JSON.stringify({ ...counts, adminRegisterStatus: res.status }));
  await closeDatabase(); // flushes the on-disk database; the process then ends by itself (no process.exit)
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
