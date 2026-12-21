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

- [ ] **8. Smoke test**
  - Signed out: visiting `/` redirects to `/sign-in`, and `POST /api/research` returns 401.
  - Signed in: research works, the navbar shows your name and a *Sign out* button.
  - History: after a report finishes, it appears at `/history` (newest first), and clicking it
    opens the full report at `/history/<id>`. A report you *Stop* partway is not saved.
  - Optional isolation check: sign up a second account (temporarily allow sign-ups) and confirm
    it can't see the first account's reports, including by pasting a `/history/<id>` URL.
    You should get a 404.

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
| Schema migration (auth + `report` table) | `scripts/migrate.mjs` (`npm run db:migrate`) |

The proxy only checks that a session cookie *exists*. It can't tell whether the cookie is valid.
Anything that matters (spending API credits, reading user data) must call `getSession()` on the
server, as `/api/research` and the history pages do.

### `report` table

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key, used in `/history/<id>` |
| `user_id` | text | References `user.id`. Deleting a user deletes their reports |
| `question` | text | The user's question for that run |
| `content` | text | The report as markdown (citations included) |
| `created_at` | timestamptz | Defaults to now |

Indexed on `(user_id, created_at DESC)` for the history list. To change the schema, add SQL to
`APP_SCHEMA` in `scripts/migrate.mjs` (use `IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS` so reruns
stay safe) and rerun `npm run db:migrate`. If the schema grows much, consider switching to a
migration tool such as Drizzle.

## Later ideas

- **Google/GitHub sign-in:** add `socialProviders` in `src/lib/auth.ts`.
  [Docs](https://www.better-auth.com/docs/authentication/google)
- **Email verification / password reset:** needs an email provider (e.g. Resend). Set
  `sendResetPassword` and `emailVerification` in `src/lib/auth.ts`.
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
