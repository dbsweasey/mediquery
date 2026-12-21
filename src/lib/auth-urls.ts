/**
 * Works out Better Auth's baseURL and trustedOrigins from the environment.
 *
 * Better Auth rejects sign-in/sign-up POSTs whose Origin isn't trusted ("Invalid
 * origin"); that check is its CSRF protection. Vercel previews are served from
 * per-deployment and per-branch URLs, so we trust exactly *this* deployment's
 * own URLs, which Vercel sets in system env vars (not user input).
 *
 * Security notes:
 * - Never trust `*.vercel.app`: that would let any site hosted on Vercel
 *   (including an attacker's) make authenticated requests.
 * - Hostnames are strictly validated, so a malformed env var can't inject a
 *   wildcard pattern (`*`), a path, or another scheme.
 * - Vercel vars are only used when running on Vercel (VERCEL=1).
 * - Only https origins are added; localhost comes from BETTER_AUTH_URL in dev.
 */

type Env = Record<string, string | undefined>;

// Plain DNS hostname: labels of letters/digits/hyphens, dot-separated. No wildcards, ports, paths.
const HOSTNAME = /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/i;

function httpsOrigin(host: string | undefined): string | undefined {
  if (!host) return undefined;
  const trimmed = host.trim().toLowerCase();
  return HOSTNAME.test(trimmed) ? `https://${trimmed}` : undefined;
}

/** Normalizes BETTER_AUTH_URL to an origin; rejects anything that isn't a plain http(s) URL. */
function explicitOrigin(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
    if (parsed.username || parsed.password || parsed.hostname.includes('*')) return undefined;
    return parsed.origin;
  } catch {
    return undefined;
  }
}

export function resolveAuthUrls(env: Env = process.env) {
  const explicit = explicitOrigin(env.BETTER_AUTH_URL);
  const onVercel = env.VERCEL === '1';

  const deploymentUrl = onVercel ? httpsOrigin(env.VERCEL_URL) : undefined; // unique per deployment
  const branchUrl = onVercel ? httpsOrigin(env.VERCEL_BRANCH_URL) : undefined; // stable per git branch
  const productionUrl = onVercel ? httpsOrigin(env.VERCEL_PROJECT_PRODUCTION_URL) : undefined; // prod domain

  // Canonical URL: an explicit BETTER_AUTH_URL always wins. Otherwise on
  // Vercel use the production domain in production, the branch URL in previews.
  const fallback =
    env.VERCEL_ENV === 'production' ? productionUrl ?? deploymentUrl : branchUrl ?? deploymentUrl;
  const baseURL = explicit ?? fallback;

  const trustedOrigins = [
    ...new Set([explicit, deploymentUrl, branchUrl, productionUrl].filter((o): o is string => Boolean(o))),
  ];

  return { baseURL, trustedOrigins };
}
