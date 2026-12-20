'use client';

import { useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { ResearchStep } from '@/components/ResearchStep';
import { Report } from '@/components/Report';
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
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">Med-Bot</h1>
      {messages.length === 0 && (
        <div className="flex flex-col items-start gap-2">
          <p className="text-zinc-5000">
            Ask a medical question and I'll search published research for an answer. Try one of these:
          </p>
          {exampleQuestions.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => sendMessage({ text: question })}
              className="rounded border border-zinc-300 px-3 py-2 text-left dark:border-zinc-700"
            >
              {question}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-4">
        {messages.map((message) => (
          <div key={message.id}>
            <strong>{message.role === 'user' ? 'You' : 'Med-Bot'}: </strong>
            {message.parts.map((part, i) => {
              switch (part.type) {
                case 'text':
                  return message.role === 'user' ? (
                    <span key={i} className="whitespace-pre-wrap">
                      {part.text}
                    </span>
                  ) : (
                    <Report key={i} text={part.text} />
                  );
                case 'tool-searchPubMed':
                case 'tool-getAbstracts':
                  return <ResearchStep key={part.toolCallId} part={part} />;
                default:
                  return null;
              }
            })}
          </div>
        ))}
      </div>

      {isBusy && <p className="animate-pulse text-sm text-zinc-500">Researching...</p>}
      {error && (
        <div role="alert" className="rounded border border-red-300 p-3 text-sm text-red-700 dark:border-red-800 dark:text-red-300">
          Something went wrong.{' '}
          <button type="button" onClick={() => regenerate()}
          className="underline">
            Try again
          </button>
        </div>
      )}
      
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!input.trim()) return;
          sendMessage({ text: input });
          setInput('');
        }}
      >
        <input
          className="flex-1 rounded border border-zinc-300 p-2 dark:border-zinc-700 dark:bg-zinc-900"
          value={input}
          placeholder="Ask a medical research question..."
          onChange={(e) => setInput(e.currentTarget.value)}
          disabled={isBusy}
        />
        {isBusy ? (
          <button type="button" onClick={stop} className="rounded border px-4">
            Stop
          </button>
        ) : (
          <button type="submit" className="rounded bg-black px-4 text-white dark:bg-white dark:text-black">
            Ask
          </button>
        )}
      </form>
    </main>
  );
}