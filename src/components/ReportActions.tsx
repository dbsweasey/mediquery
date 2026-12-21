'use client';

import { useRef, useState } from 'react';
import { authClient } from '@/lib/auth-client';

type SendState = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent' } | { kind: 'error'; message: string };

const buttonStyle =
  'inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium transition-colors hover:border-primary hover:text-primary disabled:opacity-50';

/**
 * Print + Email buttons for a finished report. Print prints only the nearest
 * ancestor marked [data-print-target] (flagged [data-print-active] while printing).
 * Email needs a saved report (reportId)
 * and a signed-in user, and is hidden otherwise.
 */
export function ReportActions({ reportId, question }: { reportId?: string; question: string }) {
  const { data: session } = authClient.useSession();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<SendState>({ kind: 'idle' });

  function print(e: React.MouseEvent<HTMLButtonElement>) {
    // Only marks which report to print. Light colors for print come from CSS
    // (dark styles are screen-only), so the on-screen theme never changes.
    const target = e.currentTarget.closest('[data-print-target]');
    const root = document.documentElement;
    target?.setAttribute('data-print-active', '');
    root.setAttribute('data-printing', '');
    const restore = () => {
      target?.removeAttribute('data-print-active');
      root.removeAttribute('data-printing');
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
  }

  function openEmail() {
    setState({ kind: 'idle' });
    dialogRef.current?.showModal();
  }

  async function sendEmail() {
    if (!reportId) return;
    setState({ kind: 'sending' });
    try {
      const res = await fetch(`/api/reports/${encodeURIComponent(reportId)}/email`, { method: 'POST' });
      if (res.ok) return setState({ kind: 'sent' });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setState({ kind: 'error', message: data.error ?? 'The email could not be sent. Please try again.' });
    } catch {
      setState({ kind: 'error', message: 'Network error. Please try again.' });
    }
  }

  const email = session?.user.email;
  const canEmail = Boolean(reportId && email);

  return (
    <div className="flex items-center gap-2 print:hidden">
      <button type="button" onClick={print} className={buttonStyle}>
        <PrinterIcon /> Print
      </button>
      {canEmail && (
        <button type="button" onClick={openEmail} className={buttonStyle}>
          <MailIcon /> Email
        </button>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="email-dialog-title"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-border bg-background p-6 text-foreground shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-sm"
      >
        <h2 id="email-dialog-title" className="text-lg font-semibold">
          {state.kind === 'sent' ? 'Report sent' : 'Email this report?'}
        </h2>

        {state.kind === 'sent' ? (
          <p className="mt-2 text-sm text-muted">
            Sent to <strong className="text-foreground">{email}</strong>. It may take a minute to arrive. Check your spam
            folder if you don&apos;t see it.
          </p>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">
              We&apos;ll send <span className="font-medium text-foreground">&ldquo;{question}&rdquo;</span> to your
              registered email:
            </p>
            <p className="mt-3 rounded-lg bg-surface px-3 py-2 text-sm font-medium">{email}</p>
            {state.kind === 'error' && (
              <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
                {state.message}
              </p>
            )}
          </>
        )}

        <div className="mt-6 flex justify-end gap-2">
          {state.kind === 'sent' ? (
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
            >
              Done
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-accent"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={sendEmail}
                disabled={state.kind === 'sending'}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
              >
                {state.kind === 'sending' ? 'Sending…' : 'Send email'}
              </button>
            </>
          )}
        </div>
      </dialog>
    </div>
  );
}

function PrinterIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <path d="M6 14h12v8H6z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-10 6L2 7" />
    </svg>
  );
}
