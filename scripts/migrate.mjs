// Creates/updates the database schema: Better Auth's tables (user, session,
// account, verification) plus the app's own tables (report, feedback).
// Usage: npm run db:migrate   (reads DATABASE_URL from .env.local). Safe to rerun.
//
// Keep the auth config's schema-affecting options in sync with src/lib/auth.ts.
// If you add a Better Auth plugin that adds tables/fields there (e.g. admin,
// twoFactor), add it here too. nextCookies adds no tables, so it's omitted.
import { Pool } from 'pg';
import { getMigrations } from 'better-auth/db/migration';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Add it to .env.local (see docs/AUTH_SETUP.md).');
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// App tables. Must run after the auth tables, since report references "user".
// Add new tables/columns here with IF NOT EXISTS so reruns are harmless.
const APP_SCHEMA = `
CREATE TABLE IF NOT EXISTS report (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  question   text NOT NULL,
  content    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS report_user_created_idx ON report (user_id, created_at DESC);
-- Email cooldown (one email per report per minute).
ALTER TABLE report ADD COLUMN IF NOT EXISTS last_emailed_at timestamptz;
-- In-app feedback (bug reports, feature requests, general comments).
CREATE TABLE IF NOT EXISTS feedback (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('bug', 'idea', 'other')),
  message    text NOT NULL,
  page       text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS feedback_created_idx ON feedback (created_at DESC);
CREATE INDEX IF NOT EXISTS feedback_user_created_idx ON feedback (user_id, created_at DESC);
`;

try {
  const { toBeCreated, toBeAdded, runMigrations } = await getMigrations({
    database: pool,
    emailAndPassword: { enabled: true },
  });

  if (!toBeCreated.length && !toBeAdded.length) {
    console.log('Auth schema is already up to date.');
  } else {
    for (const t of toBeCreated) console.log(`create table ${t.table}`);
    for (const t of toBeAdded) console.log(`add to ${t.table}: ${Object.keys(t.fields).join(', ')}`);
    await runMigrations();
  }

  await pool.query(APP_SCHEMA);
  console.log('App schema (report, feedback) is up to date.');
  console.log('Done.');
} finally {
  await pool.end();
}
