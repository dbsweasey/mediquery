import { inspect } from 'node:util';

// Server-side error logging that never writes secrets to the logs.
//
// Library errors can quote the values they were given. Node's fetch, for
// example, puts a malformed Authorization header (API key included) in its
// error message. Logs are read by more people and tools than env vars are, so
// every logged error goes through here and any secret value is replaced.

const SECRET_ENV_VARS = ['RESEND_API_KEY', 'OPENAI_API_KEY', 'BETTER_AUTH_SECRET', 'DATABASE_URL'];
// Shorter fragments are skipped so ordinary words never get redacted.
const MIN_SECRET_LENGTH = 8;

function secretValues(): string[] {
  const values: string[] = [];
  for (const name of SECRET_ENV_VARS) {
    const raw = process.env[name];
    if (!raw) continue;
    // Whole value, trimmed value, and each line/word (a pasted multi-line value
    // may only show up in part).
    values.push(raw, raw.trim(), ...raw.split(/\s+/));
  }
  try {
    const password = new URL(process.env.DATABASE_URL ?? '').password;
    if (password) values.push(password, decodeURIComponent(password));
  } catch {
    // Not a URL: the whole value is already covered above.
  }
  // Longest first, so a full value is replaced before any fragment of it.
  return [...new Set(values)].filter((v) => v.length >= MIN_SECRET_LENGTH).sort((a, b) => b.length - a.length);
}

export function redactSecrets(text: string): string {
  for (const secret of secretValues()) text = text.split(secret).join('[REDACTED]');
  return text;
}

/** Like console.error(context, error), with stack, cause and fields kept, minus secrets. */
export function logError(context: string, error: unknown) {
  console.error(`${context}: ${redactSecrets(inspect(error, { depth: 4 }))}`);
}
