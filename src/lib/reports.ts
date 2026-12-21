import { pool } from './db';

// Data access for saved reports. Every query is scoped to a user ID, so one
// user can never read another user's reports. Table is created by `npm run db:migrate`.

export type ReportSummary = {
  id: string;
  question: string;
  preview: string;
  createdAt: Date;
};

export type SavedReport = {
  id: string;
  question: string;
  content: string;
  createdAt: Date;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `id` is generated up front so the client can be told it while the report streams. */
export async function saveReport(id: string, userId: string, question: string, content: string) {
  await pool.query('INSERT INTO report (id, user_id, question, content) VALUES ($1, $2, $3, $4)', [
    id,
    userId,
    question,
    content,
  ]);
}

export const EMAIL_COOLDOWN_SECONDS = 60;

/**
 * Atomically claims the right to email a report: succeeds only if the user owns
 * it and it wasn't emailed in the last EMAIL_COOLDOWN_SECONDS. Prevents repeat
 * clicks (or scripts) from spamming the inbox or burning the email quota.
 */
export async function claimEmailSlot(userId: string, id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const { rowCount } = await pool.query(
    `UPDATE report SET last_emailed_at = now()
      WHERE id = $1 AND user_id = $2
        AND (last_emailed_at IS NULL OR last_emailed_at < now() - make_interval(secs => $3))`,
    [id, userId, EMAIL_COOLDOWN_SECONDS],
  );
  return rowCount === 1;
}

/** Undo a claim when sending failed, so the user can retry immediately. */
export async function releaseEmailSlot(userId: string, id: string) {
  await pool.query('UPDATE report SET last_emailed_at = NULL WHERE id = $1 AND user_id = $2', [id, userId]);
}

export async function listReports(userId: string): Promise<ReportSummary[]> {
  const { rows } = await pool.query(
    `SELECT id, question, left(content, 400) AS preview, created_at
       FROM report WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId],
  );
  return rows.map((r) => ({ id: r.id, question: r.question, preview: r.preview, createdAt: r.created_at }));
}

export async function getReport(userId: string, id: string): Promise<SavedReport | null> {
  if (!UUID.test(id)) return null; // avoid a Postgres error on malformed IDs
  const { rows } = await pool.query(
    'SELECT id, question, content, created_at FROM report WHERE id = $1 AND user_id = $2',
    [id, userId],
  );
  const r = rows[0];
  return r ? { id: r.id, question: r.question, content: r.content, createdAt: r.created_at } : null;
}
