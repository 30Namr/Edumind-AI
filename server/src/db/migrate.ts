import fs from 'fs';
import path from 'path';
import { closeDatabase, getDatabase, type Database } from './index';

/**
 * Applies every database/migrations/NNN_*.sql file that has not run yet, in order.
 * Applied files are recorded in the schema_migrations table, so running this again is harmless.
 * A transaction-level advisory lock stops two serverless instances from migrating at the same time.
 *
 *   npm run db:migrate
 */
const MIGRATIONS_DIR = path.resolve(__dirname, '../../../database/migrations');
const LOCK_ID = 727274; // arbitrary, just has to be the same everywhere

export async function runMigrations(db?: Database, dir: string = MIGRATIONS_DIR): Promise<string[]> {
  const database = db ?? (await getDatabase());
  const files = fs
    .readdirSync(dir)
    .filter((f) => /^\d+.*\.sql$/.test(f))
    .sort();

  const applied: string[] = [];
  await database.transaction(async (tx) => {
    await tx.query('select pg_advisory_xact_lock($1)', [LOCK_ID]);
    await tx.exec(
      'create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())'
    );
    const done = new Set((await tx.query<{ version: string }>('select version from schema_migrations')).rows.map((r) => r.version));

    for (const file of files) {
      if (done.has(file)) continue;
      await tx.exec(fs.readFileSync(path.join(dir, file), 'utf8'));
      await tx.query('insert into schema_migrations (version) values ($1)', [file]);
      applied.push(file);
    }
  });
  return applied;
}

if (require.main === module) {
  runMigrations()
    .then(async (applied) => {
      console.log(
        applied.length ? `[EduMind DB] Applied migrations: ${applied.join(', ')}` : '[EduMind DB] Database is up to date.'
      );
      await closeDatabase();
    })
    .catch((err) => {
      console.error('[EduMind DB] Migration failed:', err);
      process.exit(1);
    });
}
