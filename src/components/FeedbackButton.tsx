'use client';

import { useRef, useState } from 'react';
import { authClient } from '@/lib/auth-client';
import { FEEDBACK_KINDS, FEEDBACK_LABELS, FEEDBACK_MAX_LENGTH, type FeedbackKind } from '@/lib/feedback-kinds';

type SendState = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent' } | { kind: 'error'; message: string };

const SHORT_LABELS: Record<FeedbackKind, string> = { bug: 'Bug', idea: 'Idea', other: 'Other' };
const PLACEHOLDERS: Record<FeedbackKind, string> = {
  bug: 'What happened, and what did you expect instead?',
  idea: 'What would make MediQuery more useful?',
  other: 'Anything on your mind. Criticism welcome.',
};

/**
 * Navbar button that opens a quick feedback form. Shown only to signed-in users.
 * The current page is attached automatically so bug reports have context.
 * A draft survives closing the dialog; it's cleared once sent.
 */
export function FeedbackButton() {
  const { data: session } = authClient.useSession();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [kind, setKind] = useState<FeedbackKind>('bug');
  const [message, setMessage] = useState('');
  const [state, setState] = useState<SendState>({ kind: 'idle' });

  if (!session) return null;

  function open() {
    if (state.kind !== 'sending') setState({ kind: 'idle' });
    dialogRef.current?.showModal();
    textRef.current?.focus();
  }

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    if (!message.trim() || state.kind === 'sending') return;
    setState({ kind: 'sending' });
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, message, page: window.location.pathname + window.location.search }),
      });
      if (res.ok) {
        setMessage('');
        return setState({ kind: 'sent' });
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setState({ kind: 'error', message: data.error ?? 'Your feedback could not be sent. Please try again.' });
    } catch {
      setState({ kind: 'error', message: 'Network error. Please try again.' });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        title="Send feedback"
        className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:border-primary hover:text-primary print:hidden"
      >
        <ChatIcon />
        <span className="hidden sm:inline">Feedback</span>
        <span className="sr-only sm:hidden">Feedback</span>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="feedback-dialog-title"
        // Click on the backdrop closes it.
        onClick={(e) => e.target === e.currentTarget && dialogRef.current?.close()}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-border bg-background p-6 text-foreground shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-sm"
      >
        {state.kind === 'sent' ? (
          <>
            <h2 id="feedback-dialog-title" className="text-lg font-semibold">
              Thank you!
            </h2>
            <p className="mt-2 text-sm text-muted">Your feedback was sent. It really helps improve MediQuery.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setState({ kind: 'idle' })}
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-accent"
              >
                Send more
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => dialogRef.current?.close()}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
              >
                Done
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={send}>
            <h2 id="feedback-dialog-title" className="text-lg font-semibold">
              Send feedback
            </h2>
            <p className="mt-1 text-sm text-muted">Bugs, ideas, complaints: all of it helps.</p>

            <div role="radiogroup" aria-label="Feedback type" className="mt-4 flex gap-2">
              {FEEDBACK_KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={kind === k}
                  title={FEEDBACK_LABELS[k]}
                  onClick={() => setKind(k)}
                  className={`flex-1 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                    kind === k
                      ? 'border-primary bg-accent text-primary'
                      : 'border-border hover:border-primary hover:text-primary'
                  }`}
                >
                  {SHORT_LABELS[k]}
                </button>
              ))}
            </div>

            <label htmlFor="feedback-message" className="sr-only">
              Message
            </label>
            <textarea
              id="feedback-message"
              ref={textRef}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send();
              }}
              required
              rows={5}
              maxLength={FEEDBACK_MAX_LENGTH}
              placeholder={PLACEHOLDERS[kind]}
              className="mt-3 w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />

            {state.kind === 'error' && (
              <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
                {state.message}
              </p>
            )}

            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="hidden text-xs text-muted sm:inline">Ctrl/⌘ + Enter to send</span>
              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  onClick={() => dialogRef.current?.close()}
                  className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-accent"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={state.kind === 'sending' || !message.trim()}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
                >
                  {state.kind === 'sending' ? 'Sending…' : 'Send'}
                </button>
              </div>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}

function ChatIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}
