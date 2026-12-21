import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSession } from './auth';

/**
 * For Server Components: returns the signed-in user or redirects to sign-in.
 * Reads request headers, so callers must render inside a <Suspense> boundary
 * (Cache Components requirement).
 */
export async function requireUser(returnTo: string) {
  const session = await getSession(await headers());
  if (!session) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  return session.user;
}

// Server-rendered dates use UTC so output is stable regardless of server locale/TZ.
export function formatDate(date: Date) {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
