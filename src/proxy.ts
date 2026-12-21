import { NextResponse, type NextRequest } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';
import { getSession } from '@/lib/auth';
import { safeNextPath } from '@/lib/safe-next';
import { logError } from '@/lib/log';

const AUTH_PAGES = ['/sign-in', '/sign-up'];

/**
 * - Most routes: optimistic check only (is there a session cookie?), no DB call.
 *   Signed-out visitors go to /sign-in. The real check happens server-side
 *   (getSession in /api/research, the history pages, the email endpoint).
 * - /sign-in and /sign-up: if the visitor is *actually* signed in, send them on.
 *   This verifies the session against the DB (only when a cookie is present), so
 *   an expired/invalid cookie can't lock someone out of the sign-in page.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!process.env.DATABASE_URL) {
    if (process.env.NODE_ENV === 'development') return NextResponse.next();
    return new Response('Auth is not configured (DATABASE_URL is not set)', { status: 500 });
  }

  if (pathname.startsWith('/api/auth')) return NextResponse.next();

  const hasCookie = Boolean(getSessionCookie(request));

  if (AUTH_PAGES.includes(pathname)) {
    if (hasCookie && (await isSignedIn(request))) {
      const next = safeNextPath(request.nextUrl.searchParams.get('next'));
      return NextResponse.redirect(new URL(next, request.url));
    }
    return NextResponse.next();
  }

  if (hasCookie) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const signIn = new URL('/sign-in', request.url);
  if (pathname !== '/') signIn.searchParams.set('next', pathname + search);
  return NextResponse.redirect(signIn);
}

async function isSignedIn(request: NextRequest) {
  try {
    return Boolean(await getSession(request.headers));
  } catch (error) {
    // DB unreachable etc.: fail open to the sign-in page rather than erroring.
    logError('Session check failed in proxy', error);
    return false;
  }
}

export const config = {
  // Public files: icons (so the sign-in page has a favicon) and /brand/* (logo for email avatars/BIMI).
  matcher: '/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|brand/).*)',
};
