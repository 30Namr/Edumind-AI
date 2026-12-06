// Rebuilds database/schema.sql from every file in database/migrations, in order.
//   node database/build-schema.js
// schema.sql is what you paste into the Supabase SQL editor (or run with psql) to create all tables at once.
const fs = require('fs');
const path = require('path');

const migrationsDir = path.join(__dirname, 'migrations');
const files = fs
  .readdirSync(migrationsDir)
  .filter((name) => /^\d+.*\.sql$/.test(name))
  .sort();

const header = [
  '-- =====================================================================',
  '-- EduMind AI - complete database schema (generated, do not edit by hand)',
  '--',
  '-- This is every file in database/migrations joined in order. Paste it into the',
  '-- Supabase SQL editor (or run it with psql) to create all tables in one go.',
  '-- Regenerate with:  node database/build-schema.js',
  '-- =====================================================================',
  '',
  '',
].join('\n');

const body = files.map((name) => fs.readFileSync(path.join(migrationsDir, name), 'utf8')).join('\n');
fs.writeFileSync(path.join(__dirname, 'schema.sql'), header + body);
console.log(`schema.sql rebuilt from ${files.length} migration file(s): ${files.join(', ')}`);
