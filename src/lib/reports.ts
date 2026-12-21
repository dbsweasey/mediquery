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

export async function saveReport(userId: string, question: string, content: string) {
  await pool.query('INSERT INTO report (user_id, question, content) VALUES ($1, $2, $3)', [
    userId,
    question,
    content,
  ]);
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
