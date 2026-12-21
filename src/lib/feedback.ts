import { pool } from './db';
import { FEEDBACK_LABELS, type FeedbackKind } from './feedback-kinds';
import { SIGNUP_CONTACT_EMAIL } from './signup';

// In-app feedback (bug reports, feature requests, anything else). Saved to the
// `feedback` table (created by `npm run db:migrate`) and, when email is set up,
// forwarded to FEEDBACK_EMAIL (defaults to the sign-up contact address).

export { FEEDBACK_KINDS, FEEDBACK_LABELS, FEEDBACK_MAX_LENGTH, type FeedbackKind } from './feedback-kinds';

/** Per user, per rolling hour. Generous for real use, stops runaway scripts. */
export const FEEDBACK_HOURLY_LIMIT = 20;

export const feedbackRecipient = () => process.env.FEEDBACK_EMAIL?.trim() || SIGNUP_CONTACT_EMAIL;

export async function countRecentFeedback(userId: string) {
  const { rows } = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM feedback WHERE user_id = $1 AND created_at > now() - interval '1 hour'`,
    [userId],
  );
  return rows[0]?.n ?? 0;
}

export async function saveFeedback(f: {
  userId: string;
  kind: FeedbackKind;
  message: string;
  page: string | null;
  userAgent: string | null;
}) {
  await pool.query(
    'INSERT INTO feedback (user_id, kind, message, page, user_agent) VALUES ($1, $2, $3, $4, $5)',
    [f.userId, f.kind, f.message, f.page, f.userAgent],
  );
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function oneLine(text: string, max = 80) {
  const clean = text.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return clean.length > max ? clean.slice(0, max - 1) + '…' : clean;
}

/** Everything user-supplied is escaped; the message is shown as plain text. */
export function buildFeedbackEmail(f: {
  kind: FeedbackKind;
  message: string;
  page: string | null;
  userName: string;
  userEmail: string;
  pageUrl?: string;
}) {
  const label = FEEDBACK_LABELS[f.kind];
  const from = f.userName ? `${f.userName} <${f.userEmail}>` : f.userEmail;
  const where = f.page ?? 'unknown page';

  const text = `${label} from ${from}\nPage: ${where}\n\n${f.message}\n`;
  const pageHtml = f.pageUrl
    ? `<a href="${escapeHtml(f.pageUrl)}" style="color:#1d5fd1">${escapeHtml(where)}</a>`
    : escapeHtml(where);
  const html = `<div style="font-family:system-ui,sans-serif;color:#0f1f3d;max-width:600px">
<h1 style="font-size:18px;margin:0 0 4px">${escapeHtml(label)}</h1>
<div style="color:#5b6b85;font-size:13px;margin-bottom:16px">From ${escapeHtml(from)} · ${pageHtml}</div>
<div style="white-space:pre-wrap;line-height:1.6">${escapeHtml(f.message)}</div>
</div>`;

  return { subject: `[MediQuery ${label}] ${oneLine(f.message)}`, html, text };
}
