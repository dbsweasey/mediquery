import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import { pool } from './db';
import { resolveAuthUrls } from './auth-urls';

/**
 * Auth is only enforced once DATABASE_URL is set. In development without it,
 * the app stays open (same as the old APP_PASSWORD proxy); in production it
 * refuses requests. See docs/AUTH_SETUP.md.
 */
export const authConfigured = Boolean(process.env.DATABASE_URL);

// baseURL + exact origins of this deployment (fixes "Invalid origin" on Vercel previews).
const { baseURL, trustedOrigins } = resolveAuthUrls();

export const auth = betterAuth({
  baseURL,
  trustedOrigins,
  database: pool,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    // Set DISABLE_SIGNUP=true once your own account exists, so strangers
    // can't create accounts and spend your API credits.
    disableSignUp: process.env.DISABLE_SIGNUP === 'true',
  },
  // nextCookies must be last: lets server actions/route handlers set auth cookies.
  plugins: [nextCookies()],
});

/** Returns the session for a request, or null. Use this for real (server-side) checks. */
export async function getSession(headers: Headers) {
  return auth.api.getSession({ headers });
}
