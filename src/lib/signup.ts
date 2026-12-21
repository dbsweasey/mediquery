/**
 * Set DISABLE_SIGNUP=true once your own account exists, so strangers can't
 * create accounts and spend your API credits. Read by the auth config (which
 * enforces it) and the sign-up page (which tells visitors up front).
 */
export function signUpDisabled() {
  return process.env.DISABLE_SIGNUP === 'true';
}

export const SIGNUP_CONTACT_EMAIL = 'davidbsweasey@gmail.com';
