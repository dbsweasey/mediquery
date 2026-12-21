# Database & auth setup (to do once Neon is ready)

MediQuery uses [Better Auth](https://www.better-auth.com) (email + password) instead of the old
`APP_PASSWORD` basic-auth proxy. Users, sessions, and each user's **report history** are stored
in Postgres (Neon).

**Until this is done:** in `npm run dev` the app stays open with no login, same as before. In
production, every request returns a 500 ("Auth is not configured") until `DATABASE_URL` is set,
so finish this checklist **before deploying**.

## Checklist

- [ ] **1. Create the Neon database**
  - Create a project at [console.neon.tech](https://console.neon.tech).
  - Copy the connection string from *Connect*. Use the **pooled** one (host contains `-pooler`).
    It looks like `postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require`.
  - Optional: create a separate Neon **branch** for development so local testing doesn't touch
    production users.

- [ ] **2. Generate an auth secret**
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
  ```

- [ ] **3. Add env vars to `.env.local`** (already gitignored)
  ```bash
  DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require"
  BETTER_AUTH_SECRET="<output from step 2>"
  BETTER_AUTH_URL="http://localhost:3000"
  ```
  - Remove `APP_PASSWORD`. Nothing reads it anymore.

- [ ] **4. Create the tables**
  ```bash
  npm run db:migrate
  ```
  This creates the auth tables (`user`, `session`, `account`, `verification`) and the `report`
  table for history. It's safe to rerun, and you should **rerun it whenever you pull changes that
  touch `scripts/migrate.mjs`**.

- [ ] **5. Create your account**
  - `npm run dev`, open http://localhost:3000. You'll be redirected to `/sign-in`.
  - Click *Create an account*. Passwords must be at least 10 characters.

- [ ] **6. Lock down sign-ups** (recommended. Otherwise anyone with the URL can sign up and
  spend your OpenAI credits.)
  ```bash
  DISABLE_SIGNUP="true"
  ```
  Restart the dev server. To add someone later, temporarily remove this, let them sign up, then
  turn it back on.

- [ ] **7. Production env vars** (Vercel → Project → Settings → Environment Variables)
  - `DATABASE_URL`: the production Neon connection string. If you use the Vercel ↔ Neon
    integration, it sets this for you; check that the name matches `DATABASE_URL`.
  - `BETTER_AUTH_SECRET`: generate a **different** secret from dev.
  - `BETTER_AUTH_URL`: **Production only.** Your production URL, e.g.
    `https://mediquery.example.com`. If you skip it, the app falls back to Vercel's production
    domain, but setting it explicitly is clearer.
  - `DISABLE_SIGNUP=true` (after creating your account there).
  - Delete `APP_PASSWORD`.
  - If prod uses a different Neon branch/DB than dev, run the migration against it once:
    put the prod URL in `DATABASE_URL` temporarily and run `npm run db:migrate`.

- [ ] **7b. Preview env vars** (same screen, *Preview* environment)
  - `DATABASE_URL`: ideally a **separate Neon branch**, so test sign-ups and reports don't land
    in production data. Run `npm run db:migrate` against it once.
  - `BETTER_AUTH_SECRET`: its own secret.
  - **Don't set `BETTER_AUTH_URL` for Preview** (delete it if it's there). Previews are served
    from a per-deployment URL *and* a per-branch URL (`<project>-git-<branch>-<team>.vercel.app`).
    The app reads both from Vercel's built-in env vars (`VERCEL_URL`, `VERCEL_BRANCH_URL`) and
    trusts exactly those two. A fixed `BETTER_AUTH_URL` that doesn't match the URL you're on
    causes **"Invalid origin"** on sign-in. If you do set it, it's trusted *in addition* to them.
  - Requires Vercel's *Automatically expose System Environment Variables* setting, which is on by
    default (Project → Settings → Environment Variables).
  - Env var changes only apply to **new deployments**, so redeploy after editing.
  - Troubleshooting "Invalid origin": the deployment's runtime logs show
    `Invalid origin: <url>` and the current trusted list. Compare the two.

- [ ] **7c. Email reports (Resend)**. Powers the *Email* button on reports. Until this is
  done, the button shows "Email isn't set up yet." *Print* needs no setup.
  1. Create an account at [resend.com](https://resend.com) and create an **API key** with
     *Sending access* only.
  2. **Verify a sending domain** (Resend → Domains). Add the DNS records it shows to your domain
     (e.g. the one MediQuery is hosted on). Until a domain is verified you can only send from
     `onboarding@resend.dev`, and **only to the email address on your Resend account**. That's
     fine for testing.
  3. Add env vars to `.env.local` and to Vercel (Production and Preview):
     ```bash
     RESEND_API_KEY="re_..."
     EMAIL_FROM="MediQuery <reports@yourdomain.com>"   # or "MediQuery <onboarding@resend.dev>" for testing
     ```
  4. **Rerun `npm run db:migrate`** (for each database: dev, Preview, Production). It adds the
     `last_emailed_at` column used for the email cooldown. Without it, emailing fails with a
     database error.

- [ ] **7d. Sender avatar** (optional: the logo next to the email in the inbox). Inboxes look
  this up from the **sending address/domain**, not from Resend or the email itself, so it's set up
  outside the code. You need a verified sending domain (7c step 2). Logo files are already
  served publicly: `/brand/logo-512.png` (PNG) and `/brand/bimi-logo.svg` (BIMI format).
  - **Gmail recipients (free, ~10 min).** Create a Google account *for the sending address*:
    accounts.google.com → Create account → *Use my current email address instead* → enter e.g.
    `reports@yourdomain.com`. Then set its profile photo to `public/brand/logo-512.png`. Gmail
    shows that photo for mail from that address. Google sends a verification code to the
    address, and Resend can't receive mail, so set up forwarding first (e.g. Cloudflare Email
    Routing or your registrar's email forwarding) to an inbox you can read.
  - **BIMI (the standard; Yahoo/AOL free, Gmail/Apple need a paid certificate).**
    1. DMARC must be enforced. Add a TXT record `_dmarc.yourdomain.com` =
       `v=DMARC1; p=quarantine; rua=mailto:you@yourdomain.com` (Resend's domain setup already
       covers SPF/DKIM. Start with `p=none` for a week and check reports if other services send
       as your domain).
    2. Add a TXT record `default._bimi.yourdomain.com` =
       `v=BIMI1; l=https://<your production domain>/brand/bimi-logo.svg;`
    3. Yahoo/AOL may then show the logo (depends on sender reputation). **Gmail and Apple Mail**
       also require a VMC or CMC certificate (from DigiCert/Entrust, roughly $1k+/year; VMC
       needs a registered trademark). Once issued, add `a=https://.../cert.pem` to the BIMI
       record. Probably not worth it until you have real users.
  - **Logo changes:** the icon artwork is in `src/app/icon.svg` and `public/brand/bimi-logo.svg`.
    `favicon.ico`, `apple-icon.png` and `public/brand/logo-512.png` are PNG renders of the same
    design, so regenerate them if the design changes.

- [ ] **8. Smoke test**
  - Signed out: visiting `/` redirects to `/sign-in`, and `POST /api/research` returns 401.
  - Signed in: research works, the navbar shows your name and a *Sign out* button.
  - History: after a report finishes, it appears at `/history` (newest first), and clicking it
    opens the full report at `/history/<id>`. A report you *Stop* partway is not saved.
  - Optional isolation check: sign up a second account (temporarily allow sign-ups) and confirm
    it can't see the first account's reports, including by pasting a `/history/<id>` URL.
    You should get a 404.
  - Print: on a finished report (home page or `/history/<id>`), *Print* shows only that report
    in light mode, with no navbar, research steps or input box.
  - Email: *Email* → the dialog shows your registered address → *Send email*. The email
    arrives with working PubMed links and a "View this report in MediQuery" link. Clicking
    *Send* again within a minute says "This report was just emailed."

## How it fits together

| Piece | File |
|---|---|
| Server config (DB, email/password, sign-up toggle) | `src/lib/auth.ts` |
| Base URL + trusted origins (local / Vercel preview / production) | `src/lib/auth-urls.ts` |
| Browser client (`signIn`, `signUp`, `useSession`) | `src/lib/auth-client.ts` |
| Auth API endpoints (`/api/auth/*`) | `src/app/api/auth/[...all]/route.ts` |
| Redirects signed-out visitors (cookie check only, no DB call) | `src/proxy.ts` |
| Real session check before running research | `src/app/api/research/route.ts` |
| Sign-in / sign-up pages | `src/app/sign-in`, `src/app/sign-up`, `src/components/AuthForm.tsx` |
| Navbar name + sign out | `src/components/UserMenu.tsx` |
| Shared Postgres connection pool | `src/lib/db.ts` |
| Report queries (always scoped to the signed-in user) | `src/lib/reports.ts` |
| Saves each finished report | `onEnd` in `src/app/api/research/route.ts` |
| History list / single report pages | `src/app/history/page.tsx`, `src/app/history/[id]/page.tsx` |
| Schema migration (auth + `report` and `feedback` tables) | `scripts/migrate.mjs` (`npm run db:migrate`) |
| Print / Email buttons + confirmation dialog | `src/components/ReportActions.tsx` |
| Email endpoint (`POST /api/reports/<id>/email`) | `src/app/api/reports/[id]/email/route.ts` |
| Email HTML (markdown → sanitized, inline-styled HTML) | `src/lib/report-email.ts` |
| Resend API call | `src/lib/email.ts` |
| Print-only CSS (prints just one report) | `@media print` in `src/app/globals.css` |
| Favicon / app icons (blue box with +) | `src/app/favicon.ico`, `src/app/icon.svg`, `src/app/apple-icon.png` |
| Public logo files (email avatar / BIMI); excluded from the auth proxy | `public/brand/` |

The proxy only checks that a session cookie *exists*. It can't tell whether the cookie is valid.
Anything that matters (spending API credits, reading user data) must call `getSession()` on the
server, as `/api/research`, the history pages and the email endpoint do.

### Email safety

- The browser sends **only a report ID**. The server loads that report from the database,
  checks it belongs to the signed-in user, and sends it **only to that user's registered
  email**. The recipient and content can't be chosen by the client.
- **One email per report per minute**, enforced in the database. Repeated clicks or scripts can't
  spam an inbox or burn through your Resend quota.
- Cross-site requests are rejected (the `Sec-Fetch-Site` check, on top of SameSite auth cookies).
- Report markdown is model output, so it's treated as untrusted. Raw HTML is dropped, text is
  escaped, only `http(s)`/`mailto` links are kept, and images are removed (no tracking pixels).
- Resend errors are logged on the server, never shown to the user.
- **Known gap:** emails aren't verified at sign-up, so the "registered email" is whatever was
  typed. With sign-ups disabled (step 6) only people you let in have accounts, but before
  opening sign-ups to the public, turn on email verification (see *Later ideas*). Otherwise
  someone could register with another person's address and send reports to it.

### `report` table

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key, used in `/history/<id>` |
| `user_id` | text | References `user.id`. Deleting a user deletes their reports |
| `question` | text | The user's question for that run |
| `content` | text | The report as markdown (citations included) |
| `created_at` | timestamptz | Defaults to now |
| `last_emailed_at` | timestamptz | Last time it was emailed (1-minute cooldown). Null if never |

Indexed on `(user_id, created_at DESC)` for the history list. To change the schema, add SQL to
`APP_SCHEMA` in `scripts/migrate.mjs` (use `IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS` so reruns
stay safe) and rerun `npm run db:migrate`. If the schema grows much, consider switching to a
migration tool such as Drizzle.

### Feedback

Signed-in users get a **Feedback** button in the navbar (bug / idea / other + a message). Each
submission is saved to the `feedback` table along with the page it was sent from. If email is set
up (`RESEND_API_KEY` + `EMAIL_FROM`), it's also emailed to `FEEDBACK_EMAIL`, which defaults to the
sign-up contact address in `src/lib/signup.ts`. The email is sent after the response, best effort:
if it fails, the feedback is still in the database. Limit: 20 submissions per user per hour,
5,000 characters each.

To read everything (e.g. in the Neon SQL editor):

```sql
SELECT f.created_at, u.email, f.kind, f.page, f.message
FROM feedback f JOIN "user" u ON u.id = f.user_id
ORDER BY f.created_at DESC;
```

| Piece | File |
|---|---|
| Button + dialog | `src/components/FeedbackButton.tsx` |
| Endpoint (`POST /api/feedback`) | `src/app/api/feedback/route.ts` |
| Queries, rate limit, notification email | `src/lib/feedback.ts` |

## Later ideas

- **Google/GitHub sign-in:** add `socialProviders` in `src/lib/auth.ts`.
  [Docs](https://www.better-auth.com/docs/authentication/google)
- **Email verification / password reset:** Resend is now wired up (`src/lib/email.ts`), so
  this mostly means setting `emailVerification` (with `requireEmailVerification: true`) and
  `sendResetPassword` in `src/lib/auth.ts`, calling `sendEmail`. **Do this before allowing
  public sign-ups** (see *Email safety*).
- **Email a copy to someone else:** deliberately not supported. Sending to arbitrary addresses
  would turn the app into a spam relay. If you want it, require verified accounts and add a
  per-user daily limit first.
- **Allowlist instead of a sign-up toggle:** add a `databaseHooks.user.create.before` hook
  that rejects emails not on a list.
- **History extras:** delete a report, search/pagination once the list gets long, and saving
  the research steps (searches and articles read) alongside the report.
- **Follow-up questions:** a follow-up in the same chat is saved as its own report, using only
  the follow-up as the title (for example "what about in children?"). Grouping a whole
  conversation into one history entry would need a `conversation` table.
- **Dates** on the history pages are shown in UTC, so a late-evening report can show the next
  day. Switch to a client-side date component if that matters.
- If you add Better Auth plugins that create tables, mirror them in `scripts/migrate.mjs`
  and rerun `npm run db:migrate`.
