// Sends email through Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email).
// Configure RESEND_API_KEY and EMAIL_FROM; see docs/AUTH_SETUP.md.

// Values pasted into a hosting dashboard (or piped into `vercel env add`) often
// pick up a trailing newline or space. In the API key that makes fetch throw
// "TypeError: Headers.append: invalid header value", so trim before use.
const resendApiKey = () => process.env.RESEND_API_KEY?.trim() ?? '';
const emailFrom = () => process.env.EMAIL_FROM?.trim() ?? '';

export const emailConfigured = () => Boolean(resendApiKey() && emailFrom());

export async function sendEmail(msg: { to: string; subject: string; html: string; text: string }) {
  const apiKey = resendApiKey();
  // Checked here so a bad key gives a clear error. fetch's own error would
  // include the key itself, which would then end up in the server logs.
  if (!/^[\x21-\x7e]+$/.test(apiKey)) throw new Error(describeBadKey(apiKey));

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: emailFrom(), to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    // Log status + Resend's error body (no secrets in it); never echo it to the client.
    throw new Error(`Resend responded ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
}

/** Says what's wrong with the key without revealing any of it. */
function describeBadKey(key: string) {
  const lines = key.split(/\r\n|\r|\n/).length;
  const problem =
    lines > 1
      ? `it spans ${lines} lines (more than the key was pasted in, e.g. other .env lines?)`
      : /\s/.test(key)
        ? 'it contains a space or tab'
        : 'it contains a non-ASCII or invisible character (often from copy-pasting)';
  return `RESEND_API_KEY is malformed: ${problem}. Re-enter it as just the key (starts with "re_"), on one line.`;
}
