'use client';

import { useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { ResearchStep } from '@/components/ResearchStep';
import { Report } from '@/components/Report';
import { ReportActions } from '@/components/ReportActions';
import type { ResearchUIMessage } from '@/agent/research-agent';

const exampleQuestions = [
  'Do statins reduce the risk of dementia?',
  'Does vitamin D help prevent falls in older adults?',
  'Is intermittent fasting effective for weight loss?',
];

export default function Home() {
  const [input, setInput] = useState('');
  const { messages, sendMessage, status, stop, error, regenerate } = useChat<ResearchUIMessage>({
    transport: new DefaultChatTransport({ api: '/api/research' }),
  });

  const isBusy = status === 'submitted' || status === 'streaming';

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-10">
      {messages.length === 0 && (
        <section className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">
              Evidence-based answers, <span className="text-primary">straight from PubMed</span>
            </h1>
            <p className="text-muted">
              Ask a medical question and I&apos;ll search published research for an answer. Try one of these:
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {exampleQuestions.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() => sendMessage({ text: question })}
                className="rounded-xl border border-border bg-surface p-4 text-left text-sm transition-colors hover:border-primary hover:bg-accent"
              >
                {question}
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-col gap-4">
        {messages.map((message, index) => {
          if (message.role !== 'user') {
            const reportText = message.parts.findLast((p) => p.type === 'text')?.text;
            const isStreaming = isBusy && index === messages.length - 1;
            const prev = messages[index - 1];
            const question =
              prev?.role === 'user' ? prev.parts.map((p) => (p.type === 'text' ? p.text : '')).join(' ').trim() : '';
            const done = Boolean(reportText) && !isStreaming;
            return (
              <div key={message.id} data-print-target className="rounded-2xl border border-border bg-surface p-5">
                {/* Shown only on paper, since the question bubble isn't printed */}
                {question && <h1 className="mb-4 hidden text-2xl font-semibold print:block">{question}</h1>}
                <div className="mb-2 flex min-h-8 items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-primary print:hidden">MediQuery</span>
                  {done && <ReportActions reportId={message.metadata?.reportId} question={question} />}
                </div>
                {message.parts.map((part, i) => {
                  switch (part.type) {
                    case 'text':
                      return <Report key={i} text={part.text} />;
                    case 'tool-searchPubMed':
                    case 'tool-getAbstracts':
                      return <ResearchStep key={part.toolCallId} part={part} />;
                    default:
                      return null;
                  }
                })}
              </div>
            );
          }
          return (
            <div
              key={message.id}
              className="self-end max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-primary-foreground"
            >
              {message.parts.map((part, i) => (part.type === 'text' ? <span key={i}>{part.text}</span> : null))}
            </div>
          );
        })}
      </div>

      {isBusy && <p className="animate-pulse text-sm text-muted">Researching...</p>}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          Something went wrong.{' '}
          <button type="button" onClick={() => regenerate()} className="font-medium underline">
            Try again
          </button>
        </div>
      )}

      <form
        className="sticky bottom-4 mt-auto flex gap-2 rounded-xl border border-border bg-background p-2 shadow-lg shadow-primary/5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!input.trim()) return;
          sendMessage({ text: input });
          setInput('');
        }}
      >
        <input
          className="flex-1 rounded-lg bg-transparent px-3 py-2 outline-none placeholder:text-muted disabled:opacity-60"
          value={input}
          placeholder="Ask a medical research question..."
          onChange={(e) => setInput(e.currentTarget.value)}
          disabled={isBusy}
        />
        {isBusy ? (
          <button
            type="button"
            onClick={stop}
            className="rounded-lg border border-border px-4 font-medium transition-colors hover:bg-accent"
          >
            Stop
          </button>
        ) : (
          <button
            type="submit"
            className="rounded-lg bg-primary px-5 font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            Ask
          </button>
        )}
      </form>
    </main>
  );
}
