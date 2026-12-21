'use client';

import { useState } from 'react';
import Link from 'next/link';
import { authClient } from '@/lib/auth-client';
import { safeNextPath } from '@/lib/safe-next';

const inputStyle =
  'w-full rounded-lg border border-border bg-background px-3 py-2 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20';

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isSignUp = mode === 'sign-up';

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email'));
    const password = String(form.get('password'));

    setPending(true);
    setError(null);
    const { error } = isSignUp
      ? await authClient.signUp.email({ email, password, name: String(form.get('name')) })
      : await authClient.signIn.email({ email, password });
    if (error) {
      setPending(false);
      setError(error.message ?? 'Something went wrong. Please try again.');
      return;
    }
    // Full page load, not router.replace: the client router may hold a cached
    // "redirect to /sign-in" for pages prefetched while signed out, which made
    // the post-sign-in redirect intermittently do nothing. Stays "pending" until
    // the new page loads.
    const next = safeNextPath(new URLSearchParams(window.location.search).get('next'));
    window.location.replace(next);
  }

  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8 shadow-lg shadow-primary/5">
        <h1 className="mb-1 text-2xl font-semibold tracking-tight">
          {isSignUp ? 'Create an account' : 'Welcome back'}
        </h1>
        <p className="mb-6 text-sm text-muted">
          {isSignUp ? 'Sign up to start researching.' : 'Sign in to continue to MediQuery.'}
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {isSignUp && (
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Name
              <input name="name" required autoComplete="name" className={inputStyle} />
            </label>
          )}
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Email
            <input name="email" type="email" required autoComplete="email" className={inputStyle} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Password
            <input
              name="password"
              type="password"
              required
              minLength={isSignUp ? 10 : undefined}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              className={inputStyle}
            />
          </label>

          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="mt-2 rounded-lg bg-primary py-2.5 font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
          >
            {pending ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          {isSignUp ? 'Already have an account? ' : 'New here? '}
          <Link href={isSignUp ? '/sign-in' : '/sign-up'} className="font-medium text-primary hover:underline">
            {isSignUp ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </div>
    </main>
  );
}
