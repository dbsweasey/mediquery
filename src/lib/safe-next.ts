/**
 * Validates a post-sign-in redirect target (the `?next=` param) so it can only
 * point inside this site. Rejects absolute URLs, protocol-relative `//host`,
 * and `/\host` (browsers treat backslashes like slashes), plus control chars.
 * Returns '/' for anything unsafe or missing.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith('/')) return '/';
  if (next.startsWith('//') || next.includes('\\') || /[\u0000-\u001f\u007f]/.test(next)) return '/';
  // Don't bounce back into the auth pages themselves.
  if (/^\/(sign-in|sign-up)(?:[/?#]|$)/.test(next)) return '/';
  return next;
}
