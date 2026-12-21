import { NextResponse, type NextRequest } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';

const PUBLIC_PATHS = ['/sign-in', '/sign-up'];

/**
 * Optimistic check only: looks for a session cookie without hitting the DB, and
 * sends signed-out visitors to /sign-in. The real check happens server-side
 * (see getSession in src/lib/auth.ts, used by /api/research).
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!process.env.DATABASE_URL) {
    if (process.env.NODE_ENV === 'development') return NextResponse.next();
    return new Response('Auth is not configured (DATABASE_URL is not set)', { status: 500 });
  }

  if (pathname.startsWith('/api/auth') || PUBLIC_PATHS.includes(pathname)) {
    return NextResponse.next();
  }

  if (getSessionCookie(request)) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const signIn = new URL('/sign-in', request.url);
  if (pathname !== '/') signIn.searchParams.set('next', pathname + search);
  return NextResponse.redirect(signIn);
}

export const config = {
  // Public files: icons (so the sign-in page has a favicon) and /brand/* (logo for email avatars/BIMI).
  matcher: '/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|brand/).*)',
};
