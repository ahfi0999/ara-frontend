# ARA Solutions LMS frontend

Next.js 15 + React + TypeScript. This folder is an independent repository root.
It contains the LMS and Lead Management UI, styles, browser-session handling and
HTTP adapters to FastAPI. It needs no database connection, Prisma, Python, or
backend source checkout.

## Run locally

Use Node.js 22 or 24 and npm. The committed `.npmrc` retains the existing UI
library peer-dependency compatibility setting; use the committed package-lock.

```sh
npm ci
cp .env.example .env
npm run dev
```

In PowerShell use `Copy-Item .env.example .env`. Fill in your own values.
The frontend is at http://localhost:3001. Set `FASTAPI_INTERNAL_URL` to the
backend service URL reachable from the Next.js server, locally http://127.0.0.1:8000.
The backend can be on another computer; these repositories do not need to be adjacent.
Server-rendered page requests wait up to 60 seconds by default, including initial
account directory reads. Set `FASTAPI_PAGE_TIMEOUT_MS` to a positive integer in
milliseconds to adjust this limit. Hosting request limits still apply.

Sign-in is our own: the sign-in page posts to `pages/api/auth/[...auth].ts`, which calls
the FastAPI sign-in API (`/api/auth/*`) and keeps the result in one encrypted, httpOnly
cookie (`lib/auth/server.ts`). Set `AUTH_SESSION_SECRET` (at least 32 characters; generate
one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) and
`APP_BASE_URL`, the address people open the LMS at (use the HTTPS address in production;
it also marks the cookie Secure). All four portals share this sign-in and use permissions.

## Responsibilities

- Pages, components, forms, layout, styles, and presentation-only permission checks.
- Next.js encrypts the browser login session and forwards its access token to FastAPI.
- `pages/api`, the Lead Management route handler, and `lib/backend-api.ts` are
  session/HTTP adapters. They contain no database access or provider business logic.
- FastAPI independently validates tokens and permissions and performs every business operation.
- Browser provider OAuth callbacks bind state to the browser; FastAPI exchanges provider tokens.

Keep the session secret server-side in this repository's local environment. Database
passwords, the backend's token-signing secret, email/AI/storage/provider credentials
belong only to backend configuration. Never prefix secrets with `NEXT_PUBLIC_`.
AWS bucket/region here describe public image hosts; no AWS access keys are required.

## Checks and production

### Trainee management

Open **Admin → Trainee directory → Manage**, or create a trainee to continue
directly to their management page. Required profile fields are First Name,
Last Name, Date of Birth, Gender, Nationality and Country. Existing trainee IDs
are preserved pending confirmation of the new country-based ID numbering policy.

The page supports course/batch assignment, six-calendar-month access for new
enrollments, dated renewals, batch changes and manual access holds with reasons.
Expiry dates are exclusive at 00:00 UTC. Payment holds remain manual. Renewal
does not remove a hold or identity block; review those separately.

Deploy the backend's `20261011_trainee_access.sql` migration before using this UI.
Run `npm run test:admin` for the profile, enrollment, renewal and navigation UI tests.

Browser acceptance: create a disposable trainee; assign a course and matching
batch; sign in as that trainee and check playback; apply a manual hold and verify
the course page denies access after refresh; remove the hold and verify access
returns. Use the isolated backend tests for expiry/renewal boundary cases without
altering live user dates. Verify real Vimeo playback on the deployment network.

```sh
npm run check:boundaries
npm run jest -- --runInBand
npm run typecheck
npm run build
npm start
```

Do not build into a directory used by a running Next process. Use a different
`FIONA_BUILD_DIR` when preparing a replacement build, then start that build.
`contracts/lead-routes.json` is the checked-in backend route contract used by frontend
adapter tests. Update it with backend route changes; tests require no sibling checkout.

## Share this repository

Create the repository from this folder only. Commit source, package.json,
package-lock.json, .npmrc, .env.example and configuration. `.gitignore` excludes
real env files, dependencies, generated builds, caches and logs. Do not share the
parent workspace, original beta, or migration archive as the frontend repository.
Inspect staged files before the first commit. No remote repository is created by setup.

The code separation is complete for these responsibilities; authenticated browser
acceptance for every portal and live provider integrations still needs validation.

Local configuration uses a single `.env` file. `.env.example` is an empty setup
template and is not loaded at runtime. Avoid creating a second `.env.local` override.
Production runs on AWS Lambda at https://learn.arasolutions.in; Dev and QA at https://learn-dev.arasolutions.in and https://learn-qa.arasolutions.in
(see CI-CD.md). Verify the deployed commit matches `dev` before testing the hosted development site.

## Management profiles and alerts

Trainer phone/address fields are stored in the account's user metadata
(`phoneNumber`, `address`) in our own sign-in database; editing these fields preserves
unrelated metadata.
The trainee directory uses profile cards with course progress, certificate records,
and CRM attendance. Attendance requires a unique active CRM learner email match in
the signed-in tenant; missing/ambiguous matches are never shown as zero attendance.
Attendance percentages use present + late over present + late + absent marks for
delivered sessions (unmarked/excused sessions are excluded).

Assignment warnings compare LMS batch start/end dates only. They are advisory,
not session-time conflict guarantees; missing schedules require manual review.
Dashboard alerts cover expiry within 7 days, trainers with no direct batch
assignment, batches starting within 30 days, and overdue open CRM follow-up tasks.
LMS and CRM alerts fail independently.

Account activity reuses the existing `TraineeAccessAudit` table, including trainer
events. It records the verified actor, not a client-supplied identity, and excludes
passwords/contact values. Historical changes without audit records cannot be
reconstructed. No schema migration is required beyond the existing trainee-access
migration.

## Leads-only client workspace

`/admin/lead-management/leads` provides source metrics, a searchable lead list,
contact editing, history, and enrollment into an LMS course and batch. Other CRM
pages redirect here and their APIs are denied. Existing LMS modules remain available.
Legacy CRM source is retained for now; its messaging and automation UI is not exposed.

The frontend calls `/api/leads`; FastAPI owns persistence and conversion through
`/api/lms/leads`. Apply the backend `20261021_lead_conversion.sql` migration to the
matching environment before releasing this UI. Local Dev has this migration;
QA/production require their own migration before rollout.

Run component checks with `node node_modules/jest/bin/jest.js --config
scripts/jest-leads.config.cjs --runInBand`. Source totals include converted leads;
conversion preserves the lead record and links it to the LMS enrollment.

Lead connections on the Leads page reports Website, Twilio WhatsApp/SMS, shared
Gmail, Interakt and Facebook setup status. Website has its own source metric.
Only the specific intake, Google connection and Gmail scheduler routes bypass the
CRM restriction; those routes still enforce their respective authentication.
The UI does not store provider secrets or mark a configured connection as verified.
See the backend Incoming lead connections section for required setup and limitations.
