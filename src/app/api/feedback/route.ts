import { after } from 'next/server';
import { authConfigured, getSession } from '@/lib/auth';
import { resolveAuthUrls } from '@/lib/auth-urls';
import { emailConfigured, sendEmail } from '@/lib/email';
import { logError } from '@/lib/log';
import {
  FEEDBACK_HOURLY_LIMIT,
  FEEDBACK_KINDS,
  FEEDBACK_MAX_LENGTH,
  buildFeedbackEmail,
  countRecentFeedback,
  feedbackRecipient,
  saveFeedback,
  type FeedbackKind,
} from '@/lib/feedback';

/**
 * Saves feedback from a signed-in user, then (best effort, after responding)
 * emails it to the app owner. The database is the source of truth, so a failed
 * email never loses feedback.
 */
export async function POST(request: Request) {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!authConfigured) return Response.json({ error: 'Not configured' }, { status: 503 });
  const session = await getSession(request.headers);
  if (!session) return Response.json({ error: 'Please sign in again.' }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { kind?: unknown; message?: unknown; page?: unknown } | null;
  const kind = FEEDBACK_KINDS.includes(body?.kind as FeedbackKind) ? (body!.kind as FeedbackKind) : null;
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  // Only keep a same-site path (e.g. "/history/abc"), never a full URL.
  const page =
    typeof body?.page === 'string' && body.page.startsWith('/') && !body.page.startsWith('//')
      ? body.page.slice(0, 300)
      : null;

  if (!kind) return Response.json({ error: 'Pick a feedback type.' }, { status: 400 });
  if (!message) return Response.json({ error: 'Please write a message.' }, { status: 400 });
  if (message.length > FEEDBACK_MAX_LENGTH) {
    return Response.json({ error: `Please keep it under ${FEEDBACK_MAX_LENGTH} characters.` }, { status: 400 });
  }

  const { user } = session;
  if ((await countRecentFeedback(user.id)) >= FEEDBACK_HOURLY_LIMIT) {
    return Response.json({ error: 'That’s a lot of feedback for one hour. Please try again later.' }, { status: 429 });
  }

  await saveFeedback({
    userId: user.id,
    kind,
    message,
    page,
    userAgent: request.headers.get('user-agent')?.slice(0, 500) ?? null,
  });

  if (emailConfigured()) {
    after(async () => {
      const { baseURL } = resolveAuthUrls();
      try {
        await sendEmail({
          to: feedbackRecipient(),
          ...buildFeedbackEmail({
            kind,
            message,
            page,
            userName: user.name,
            userEmail: user.email,
            pageUrl: baseURL && page ? baseURL + page : undefined,
          }),
        });
      } catch (error) {
        logError('Failed to email feedback (it is still saved in the database)', error);
      }
    });
  }

  return Response.json({ ok: true });
}
