import { createAgentUIStreamResponse } from 'ai';
import { researchAgent } from '@/agent/research-agent';

export const maxDuration = 300;

export async function POST(request: Request) {
  const { messages } = await request.json();

  return createAgentUIStreamResponse({
    agent: researchAgent,
    uiMessages: messages,
    abortSignal: request.signal,
  });
}