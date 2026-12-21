import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { AuthForm } from '@/components/AuthForm';
import { signUpDisabled, SIGNUP_CONTACT_EMAIL } from '@/lib/signup';

export const metadata: Metadata = { title: 'Create account · MediQuery' };

export default function SignUpPage() {
  return (
    <Suspense fallback={<main className="flex-1" />}>
      <SignUpContent />
    </Suspense>
  );
}

// Reads DISABLE_SIGNUP at request time, not build time, so changing the env
// var takes effect without a rebuild.
async function SignUpContent() {
  await connection();
  return signUpDisabled() ? <SignUpsClosed /> : <AuthForm mode="sign-up" />;
}

function SignUpsClosed() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8 shadow-lg shadow-primary/5">
        <h1 className="mb-1 text-2xl font-semibold tracking-tight">Sign-ups are disabled</h1>
        <p className="mb-6 text-sm text-muted">
          New accounts can&apos;t be created right now. If you&apos;re interested, reach out to{' '}
          <a href={`mailto:${SIGNUP_CONTACT_EMAIL}`} className="font-medium text-primary hover:underline">
            {SIGNUP_CONTACT_EMAIL}
          </a>{' '}
          to register an account.
        </p>
        <p className="text-center text-sm text-muted">
          Already have an account?{' '}
          <Link href="/sign-in" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
