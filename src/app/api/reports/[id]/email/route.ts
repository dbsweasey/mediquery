import { authConfigured, getSession } from '@/lib/auth';
import { resolveAuthUrls } from '@/lib/auth-urls';
import { emailConfigured, sendEmail } from '@/lib/email';
import { buildReportEmail } from '@/lib/report-email';
import { claimEmailSlot, getReport, releaseEmailSlot } from '@/lib/reports';
import { logError } from '@/lib/log';

/**
 * Emails one of the signed-in user's saved reports to their own registered address.
 * The client only sends a report ID: the recipient and content always come from
 * the server (session + DB), so this can't be used to email anyone else or send
 * arbitrary content.
 */
export async function POST(request: Request, ctx: RouteContext<'/api/reports/[id]/email'>) {
  // Defense in depth against cross-site requests (auth cookies are already SameSite=Lax).
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!authConfigured) return Response.json({ error: 'Not configured' }, { status: 503 });
  const session = await getSession(request.headers);
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (!emailConfigured()) {
    return Response.json({ error: 'Email is not set up yet.' }, { status: 503 });
  }

  const { id } = await ctx.params;
  const userId = session.user.id;

  // The report is saved when its stream ends, so a very quick click can arrive
  // just before the insert lands. Wait briefly before calling it missing.
  let report = await getReport(userId, id);
  for (let i = 0; !report && i < 4; i++) {
    await new Promise((r) => setTimeout(r, 750));
    report = await getReport(userId, id);
  }
  if (!report) return Response.json({ error: 'Report not found.' }, { status: 404 });

  if (!(await claimEmailSlot(userId, id))) {
    return Response.json({ error: 'This report was just emailed. Try again in a minute.' }, { status: 429 });
  }

  const { baseURL } = resolveAuthUrls();
  const email = await buildReportEmail({
    question: report.question,
    content: report.content,
    createdAt: report.createdAt,
    reportUrl: baseURL ? `${baseURL}/history/${report.id}` : undefined,
  });

  try {
    await sendEmail({ to: session.user.email, ...email });
  } catch (error) {
    logError('Failed to send report email', error);
    await releaseEmailSlot(userId, id).catch(() => {});
    return Response.json({ error: 'The email could not be sent. Please try again.' }, { status: 502 });
  }

  return Response.json({ ok: true });
}
