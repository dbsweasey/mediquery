import { createAgentUIStreamResponse } from 'ai';
import { researchAgent } from '@/agent/research-agent';
import { authConfigured, getSession } from '@/lib/auth';
import { saveReport } from '@/lib/reports';
import { logError } from '@/lib/log';

export const maxDuration = 300;

type IncomingMessage = { role?: string; parts?: { type?: string; text?: string }[] };

function textOf(message: IncomingMessage | undefined) {
  return (message?.parts ?? [])
    .filter((p) => p.type === 'text' && typeof p.text === 'string')
    .map((p) => p.text)
    .join('\n')
    .trim();
}

export async function POST(request: Request) {
  // Real auth check (the proxy only looks for a cookie). Skipped in dev until
  // DATABASE_URL is set; the proxy blocks everything in prod without it.
  const session = authConfigured ? await getSession(request.headers) : null;
  if (authConfigured && !session) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { messages } = (await request.json()) as { messages: IncomingMessage[] };
  const question = textOf(messages.findLast((m) => m.role === 'user'));
  // Chosen now so the client knows where the report will be saved (used by Email/history links).
  const reportId = session ? crypto.randomUUID() : undefined;

  return createAgentUIStreamResponse({
    agent: researchAgent,
    uiMessages: messages,
    abortSignal: request.signal,
    messageMetadata: ({ part }) => (part.type === 'start' && reportId ? { reportId } : undefined),
    // Save the finished report to the user's history. Stopped/cancelled runs aren't saved.
    onEnd: async ({ responseMessage, isAborted, isCancelled }) => {
      if (!session || !reportId || isAborted || isCancelled) return;
      const report = textOf(responseMessage as IncomingMessage);
      if (!question || !report) return;
      try {
        await saveReport(reportId, session.user.id, question, report);
      } catch (error) {
        logError('Failed to save report to history', error);
      }
    },
  });
}
