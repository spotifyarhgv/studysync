# StudySync

Persian-first collaborative study workspace for Next.js App Router, React, strict TypeScript and PostgreSQL. This is a working core implementation, not a certification of production readiness. No third-party account is required for local development.

## Run locally

Use Node 22.18+ and PostgreSQL 15+. Create an empty database owned by the role in `DATABASE_URL`. Copy `.env.example` to `.env` (keep an existing sandbox `.env`), set the URL and run:

```sh
npm ci
npx drizzle-kit migrate
npm run dev
```

Visit http://localhost:3000. The managed sandbox has already had its schema applied with `drizzle-kit push`; **do not migrate over an existing pushed schema**. For changes there use `npx drizzle-kit push`. For new installations use migrations, or execute `drizzle/0000_study.sql` and `drizzle/0001_planning.sql` in order with the database owner, not both methods. Do not run push against a shared production schema. Migrations require a direct/session connection, not transaction pooling.

`/` creates an isolated demo profile if not logged in and `DISABLE_DEMO` isn't `true`. Demo schedule and history are seeded examples. Friend portraits/statuses there are illustrative, not online people; clicks explain this. Changes in that workspace are persisted, not transferred to a registered account. `/register` creates an empty real account; use `/login` in a different browser or browser profile for the second account. Local mode uses scrypt, random opaque HTTP-only session cookies, hashed session IDs, 30-day expiry and server-side logout. Use HTTPS for production. Set `COOKIE_HTTP=true` only if testing a production build over local plain HTTP without secure cookie support. Email verification, Google and recovery require Supabase. Local mode and Supabase are separate identity backends: don't switch a populated installation without migrating its identities.

## Using the workspace

- Set your username, goal, timezone, avatar, focus duration, optional auto-break and sharing settings in onboarding/settings. Go to Subjects from settings to add courses. Ctrl/Cmd+K searches pages, tasks and rooms. The Focus page includes study history and a next-task shortcut based on priority then start time.
- Start, pause, resume, extend, stop/save or discard a timer. Custom duration zero is a stopwatch. The clock uses persisted UTC epoch milliseconds, pauses and a server offset, not accumulated client ticks. Refresh/reconnect reconciles the state. The already-open clock keeps running when disconnected; actions require a network connection. The focus mixer generates white/brown noise and wave sounds after user interaction.
- Add a friend by exact username; accept from Friends. Visibility, availability and study-start notifications are independent opt-ins and private by default. Free-time lookup returns just the first common half hour in the next 72 hours, checking unfinished schedule items and group reservations between 08:00 and 21:00 in both zones. It is a suggestion, not a booking lock.
- Create a room or invite a friend from their profile. Share the seven-day link only with intended participants. Anyone holding a valid link who is not blocked can join. Use the host's start button to begin the synchronized countdown. Room start dates are reservations, not auto-starts. Use the room's reminder preference for scheduled alerts. Chat, ready state and room timer persist. Leaving/removing the room and deleting an account can remove related data.
- Select a Jalali day in Calendar or Planner, add/edit a plan, set a reminder and optionally include it in Tasks. Click the date in the editor for monthly selection. Room creation uses a native Gregorian input with the account's local time. Tasks also support a Kanban view. Analytics uses stored sessions and scheduled items, not a seeded global dataset.

## Deploy: Vercel and Supabase

1. Create a Supabase project. Use an empty database. Run the two migration files followed by `supabase/setup.sql` in SQL Editor. Alternatively migrate with Drizzle as above, then run setup.sql. Use a trusted server connection as table owner or a role with BYPASSRLS; **never send it to the browser**. Use a Supabase pooler URL for the deployed `DATABASE_URL`. URL-encode special characters in credentials. Do not expose the pooler password or service role key via NEXT_PUBLIC variables.
2. Set both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (project URL and browser publishable/anon key). Set server-only `SUPABASE_SERVICE_ROLE_KEY` for account deletion. The browser uses Supabase Auth and sends the session token to Next.js. The API verifies the user with `auth.getUser` and scopes Drizzle operations. Supabase and the connection URL **must belong to the same project**. Register a new user to create a profile. Email confirmation and recovery delivery need working Auth email configuration. Configure SMTP for real users.
3. Enable Email/password and optionally Google in Auth Providers. For Google configure a Google OAuth web client using Supabase's callback URL shown in its dashboard; enter the client credentials there. In Auth URL Configuration configure the site URL and exact allowed redirects for `/dashboard`, `/onboarding`, and `/reset` on each trusted origin. No wildcard preview domains for production.
4. RLS is enabled in the migrations. The SQL setup revokes browser-role business table access; without a policy those tables default to deny. Only the current user's own `sync_signals` row is SELECT-able via Supabase. Only this row, containing a user ID and change timestamp, needs Postgres Changes publication. Disable other business table publications. Realtime events trigger a scoped API refresh rather than broadcasting study details. With local cookie auth a same-process EventSource stream performs invalidation; it is not a distributed broker and is disabled on Vercel. Visible tabs have a 5-second polling fallback and a 65-second presence expiry. The PWA worker caches only public assets, not account responses.
5. Import the repository in Vercel with the Next.js preset. Use Node 22+, default `npm run build`, and the environment above. Set `DISABLE_DEMO=true` for public production. Keep `.env` files out of version control. Redeploy after changing any NEXT_PUBLIC value. Verify `/api/health`, sign-up and a two-browser room invitation on the deployed hostname. Use free plans only within provider terms and quotas. Project sleep, polling, invocation/load limits, email quotas, compute and push delivery can affect reliability or incur charges. No hosting account or deployment is provisioned by this code.

### Reminders and Web Push

Generate a unique VAPID key pair locally (`npx web-push generate-vapid-keys`). Set the public key in `NEXT_PUBLIC_VAPID_KEY`, the private key in `VAPID_PRIVATE_KEY`, and `VAPID_CONTACT=mailto:you@example.com`. Set a random server-only `CRON_SECRET` (for example generate with `openssl rand -hex 32`). Redeploy. In Settings explicitly enable browser notifications over HTTPS. On iOS install the app to the Home Screen first on a supported version. Permission denial, unsupported push services and OS quiet hours can prevent delivery.

Configure an external scheduler to GET `/api/cron` **every minute** with `Authorization: Bearer <CRON_SECRET>`. For Supabase enable Cron, pg_net and Vault, add `study_origin` and `study_cron` to Vault, then run `supabase/schedule.sql`. Don't put credentials in cron SQL. Without a scheduler, reconciliation runs on dashboard reads only. A transaction claims schedule reminders and room member reminders, and closes expired sessions once. Web Push is best effort for scheduled alerts and automatic session completions; friend and room activity goes to the in-app inbox. A transport failure after commit is not retried. Browser notifications without VAPID are limited to a connected app. Test an actual push subscription and a scheduled item before launch.

## Validation

```sh
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run build
```

Start a local production server or use the managed runtime. Run only against an isolated local test database with demo enabled, no Supabase Auth, and no real delivery keys:

```sh
TEST_ORIGIN=http://localhost:3000 node --experimental-strip-types --test tests/*.mjs
```

The Playwright checks use packaged Linux Chromium; install standard Linux Chromium runtime dependencies (`libnss3`, `libnspr4`, etc.). Integration tests create and remove temporary real users; demo records persist. Tests cover timestamp math, Jalali conversion, private/opted-in activity, requests, blocking, duplicate reminders, room permissions, multi-browser synchronization, refresh, dashboard/planner actions and mobile navigation. They do not exercise external Supabase, SMTP, OAuth, a real push gateway or deployment. Browser timing is a local smoke measurement, not Lighthouse or a production SLA.

## Scope and launch checklist

- Data model deliberately consolidates several requested concepts: profile settings and daily goals live in profiles, tasks in schedules, requests and blocks in friendships, invitation tokens in rooms and shared state in study_sessions. No separate 30-table reference schema, Storage uploads, Supabase Edge Functions or additional client state libraries. Scheduling runs in a protected Next.js route. UI is Persian only with native semantic controls, CSS/Tailwind, Motion, Lucide, Recharts, Vazirmatn and Geist Mono.
- Not complete: full English translation, granular privacy audiences/presence modes, private friend groups/reporting, recurring scheduling and resizing, exam-specific planning, invitation negotiation, advanced room permissions/cycles, subtask trees, full onboarding wizard, all ambient environments, weekly/monthly and subject goal management, all requested analytics/achievements, exportable recap artwork and offline edits. The data download is the current dashboard payload, not a full account archive.
- History is bounded to 1500 records, inbox to 100, recent room messages to 150 across rooms. End time determines study day. Room participation uses membership and elapsed time rather than verified focused attention; overlapping sessions and late joins across pauses can affect reports. Manually stopping a timer saves progress. No offline collaboration is promised.
- Before public launch: add distributed rate limiting, abuse controls, durable push retry/unsubscribe management, recovery validation, session/demo cleanup, scale testing, pagination, automated accessibility and Lighthouse testing, background cron monitoring and a formal privacy/security review. Review dependency advisories including dev tooling. Production systems need backups, HTTPS, controlled server credentials and tested deletion policies.
