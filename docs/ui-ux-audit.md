# LMS UI/UX audit and migration inventory

## Timeline redesign checkpoint — 25 October 2026

Approved direction (Design canvas, "New direction — Timeline", light neutral): soft grey page (#F4F5F7), white panels, near-black ink (#111322), logo navy (#011A6E) only for primary actions and the active item, logo red (#FF3347) only for "today" and live states. Unbounded for titles and large figures, Instrument Sans for everything else (both OFL, bundled in `public/fonts` and `app/fonts`). No new modules, pages, navigation destinations, API calls or permissions.

| Area / files | Change | Preserved |
| --- | --- | --- |
| Foundation: `styles/fiona-system.css`, `styles/global.css`, `app/globals.css`, `theme/index.ts`, `tailwind.config.ts`, `app/layout.tsx` | New tokens, radii, shadows, motion; Mantine theme (pill buttons, 44px controls, display headings); Tailwind names resolve to the same tokens | Every legacy variable name still resolves; token contrast check passes |
| Shells: `components/AdminSideNav.tsx`, `components/AdminTopBar.tsx`, `components/admin-header.tsx`, `layouts/admin-layout.tsx`, `components/FionaLayout.tsx`, CRM `SimpleLeadShell` / `AppShellClient` / `Topbar` | Left sidebars replaced by a floating top dock; phone bottom bar + Navigation drawer (admin) | All 15 admin destinations, order, hrefs and active rules; trainee/trainer items, admin-portal shortcut, account menu, search, email shortcut |
| Admin dashboard: `components/admin/DashboardOverview.tsx` + module CSS | Lead sentence from returned counts; open figure groups in a 7/5 rhythm | Four groups, 16 metrics, descriptions, Manage links, provisional note, Unavailable handling |
| Batches: `components/admin/BatchWorkspace.tsx` + module CSS | Status chips with counts (replace count cards and status dropdown, same filter); rows draw dates on a shared month axis with today's line; detail = summary column + tabbed sheet | Search, open batch, create/edit, tabs, trainees, schedule, attendance, progress, modals, API calls |
| Trainee dashboard: `pages/dashboard.tsx`, `styles/trainee-dashboard.module.css` | Photo hero with pointer parallax, stats as figures, tilting course covers | Same data, links, access-restricted handling and filter |
| Leads: `features/lead-management/components/leads/SimpleLeads.tsx` | Display heading; source counts as one proportional strip plus labelled figures; table on a sheet | Total and per-source counts, filters, table, details/enroll, pagination, integrations |
| Remaining screens | Inherit tokens, theme and shell; old cyan hexes and Instrument Serif references swapped for tokens | Layouts not individually rebuilt yet |

Scope note: the canvas mockup showed a timeline, CRM panel and "Needs attention" list on the dashboard. The current `/admin` page renders only the 16 metrics, so those were not added (they would be new sections). The timeline lives on Batches, which already holds the dates.

Tests: `scripts/__tests__/admin-navigation.test.cjs` rewritten for the dock; Logo mocked in `admin-lead-shell.test.cjs`; standalone Jest configs map CSS imports to `scripts/style-mock.cjs`.

Verification in this environment: npm registry blocked, so no install, typecheck, build or Jest run. Done: syntax parse of every changed TS/TSX file; `check-design-tokens` and `check-boundaries` pass; `check-dashboard` (with stubbed `next/link`/`lucide-react`) passes all 16-metric, formatting, zero, Unavailable and link assertions, then stops at the pre-existing `Learning overview` assertion, which fails identically on the previous code. Nothing is visually verified in a browser yet.


## Premium redesign checkpoint — 21 October 2026

The existing dirty worktree is the starting point, not disposable scaffolding. The previous migration standardized foundations but did not individually verify all modules. No module is classified complete until signed-in visual and interaction checks pass.

Verified stack: Next.js 15 / React 18 / TypeScript 5, Mantine 6, TanStack Query 5 and our own sign-in; FastAPI, SQLAlchemy and PostgreSQL via psycopg on the backend. Both Next routers are in use. Existing tokens, PageHeader, MetricCard, Patterns, dialogs and notification helpers remain the foundations.

### Stage A: module and feature-preservation inventory

| Module / existing route | Starting classification | Existing functionality to preserve / design work |
| --- | --- | --- |
| Dashboard `/admin` | Partial | 16 LMS metrics, provisional trainer indication, calendar month/timezone, CRM summary/pipeline/temperature, alerts, retry and destination links. Strengthen hierarchy without inventing aggregates. |
| Batch Management `/admin/training-batches` | Unmigrated | Four distinct tabs: bulk enroll, CSV account import/template, enrollment CSV export, paginated selection and bulk unenroll. Remove duplicate title, clarify operation context and recoverable states. |
| Batches `/admin/batches` | Partial | Search, lifecycle filter, deep-linked batch filter, course links, enrollment counts, bulk enrollment link. Response has no schedule, trainer or attendance fields: do not fabricate them. |
| Courses `/admin/training-programs` | Unmigrated | Published/archived tabs, title search, create, preview, edit, module/enrollment/progress data and update timestamps. Preserve archive filtering (only the dashboard archive metric was removed). |
| Reports `/admin/analytics` | Unmigrated | Watch hours, certificates, 30-day active trainees, ranked completions and completion rate; shared reporter view. Current endpoint has no reporting-period filter or export contract. |
| Leads `/admin/lead-management/leads` | Partial | Existing CRM workspace directory, board/calendar/chart views, filters, record details, follow-ups, conversion and related learning records; preserve tenant scope and route adapter. Needs individual visual review. |
| Trainers `/admin/trainers` | Partial | Search/Add, active/inactive status, pagination, contact profile, course/batch assignments, edit/save and assignment warnings. |
| Trainee `/admin/trainee-directory` | Partial | Search/Add, directory, contact profile, enrollment/access management, renewals, attendance where matched and activity history. |
| Email Center `/admin/email-center` | Unmigrated | Mailbox connection/account selection, folders, page-local search, pagination, message details, star/trash, compose/minimize/send/reply. Fixed-width detail/composer and keyboard-only access need work. |
| Templates `/admin/templates` | Unmigrated | Built-in template directory, subject/body editing, variable insertion, variable preview and send modal. Save currently updates component state, not persistent storage; do not imply persistence. |
| Email Logs `/admin/email-logs` | Unmigrated | Server search, status/template filters, counts, pagination, log details/errors and resend. Duplicate heading and mouse-only row detail need migration. |
| Slack `/admin/slack` | Unmigrated | Configured OAuth hand-off or standard Slack sign-in. Configuration is not proof of an active connection; no channel/delivery data on this route. |
| Zoom Accounts `/admin/zoom` | Partial | Real account connection/reconnection/status, setup guidance, session linking to batch/trainer, meeting lookup/occurrences, webhook event matching. Preserve all modals and backend payloads. |
| Users & Roles `/admin/users-roles` | Partial | Search/role/status filters, account editing, role assignment, permission display, deletion and enrollment-management link. Needs accessible table/detail controls. |
| Settings `/admin/settings` | Unmigrated | General, enrollment, notifications, certificates, security, email accounts/defaults, domain controls and email-log purge. Fixed-width nested form layout needs responsive work. |

Trainer portal `/trainer`: actual assigned programs, enrollments and trainee progress. Trainee screens `/dashboard`, `/my-training`, course/content/progress/certificate views and `/profile`: preserve current authenticated data and learning flows, no admin-only links.

### Execution order and art direction

1. Stage B: honest global header actions, extend—not replace—shared page/section/table/empty-state primitives.
2. Stage C1: Dashboard → Batch Management → Batches → Courses → Reports. Operational ledger, workflow panels, searchable catalog and readable report table; not identical card compositions.
3. Stage C2: Leads → Trainers → Trainee. Preserve directory/profile and conversion interactions.
4. Stage C3: Email Center → Templates → Email Logs → Slack → Zoom Accounts. Task-specific workspaces with accessible detail views.
5. Stage C4: Users & Roles → Settings. Compact administration and responsive grouped forms.
6. Stage D: Trainer and trainee portals, including shared profile/content navigation.
7. Stage E: authenticated desktop/tablet/mobile, keyboard, reduced-motion and regression verification. Each checkpoint records actual coverage rather than treating inherited theme styling as completion.

Direction: existing Fiona sans-serif, quiet neutral canvas, blue accent reserved for navigation/actions, flat metric ledgers, restrained card boundaries, readable labels, explicit data scope, contextual working links. Keep the exact 15-item sidebar and Collapse location.

### Confirmed gaps and verification constraints

- **Security prerequisite:** `app/auth.py` exposes subject/permissions and gives `admin:dashboards` a permission override. `user_admin.py` deletion checks that permission; `program_writes.py` deletion checks update permission. This is not a verified Super-Admin-only policy. No backend policy changes are authorized implicitly by this visual migration; do not claim this requirement already holds. A trusted role/permission mapping and separate security regression review are needed.
- CRM summary returns `overall`, `byStage`, `cases`, not source aggregates. A truthful all-lead source chart needs an existing authorized reporting endpoint or an explicitly scoped API extension; do not aggregate a paginated sample as if it were all leads.
- Browser inspection initially blocked because Brave was showing unrelated ChatGPT content. User subsequently opened the LMS and authorized inspection. Authentication must not be bypassed, and QA must not send email, delete records, alter roles or change integration credentials.
- Existing repository-wide lint/format failures from the earlier checkpoint remain baseline issues. Run checks again for this checkpoint and distinguish new regressions from baseline.

### Implementation checkpoint (incremental, not full redesign completion)

| Stage / files changed in this checkpoint | Decision and preserved behavior |
| --- | --- |
| A — `docs/ui-ux-audit.md` | Recorded all 15 modules, feature inventory, stack, order and security/data limitations before implementation. |
| B — `components/admin-header.tsx`, `components/ui/Patterns.tsx` | Removed fake notification count and sample email address; existing email icon now opens Email Center. Extended existing status tones for published/sent/connected/failed. Sidebar and navigation permissions untouched. |
| C1 Dashboard — `pages/admin/index.tsx`, `components/admin/DashboardOverview.module.css`, `components/admin/CrmDashboard.tsx` | Single PageHeader, neutral CRM surface, flat metric ledger within the four preserved blocks. All 16 metrics and provisional trainer semantics retained; no archived metric or invented source chart. |
| C1 Batch Management — `pages/admin/training-batches.tsx` | One title, clearer import template link, named selection checkboxes, accessible overflow table and distinct loading/error/empty states. Four operations and mutation payloads retained. |
| C1 Batches — `pages/admin/batches.tsx` | Real lifecycle counts, existing enrollment action promoted to header; search/status/deep-link filtering and course links retained. No unsupported schedule data added. |
| C1 Courses — `pages/admin/training-programs/index.tsx` | Catalog header, responsive named search, resettable empty state, accessible table/action menus, direct edit navigation and labeled progress. Archive filter retained; current response has no thumbnail field, so no unrelated imagery added. |
| C1 Reports — `pages/admin/analytics.tsx` | Explicit cumulative/30-day scope, real local course search, original ranking retained under filtering, labeled progress and accessible report table. No fake date selector or export button. |
| C3 representative Email Logs — `pages/admin/email-logs.tsx` | Header refresh, named filters, recoverable fetch errors, skeletons and keyboard-accessible message detail buttons. Details, errors, counts, pagination and resend unchanged. |
| C3 Slack — `pages/admin/slack.tsx` | Distinguishes OAuth configuration from actual connection; existing authorization/sign-in action retained. This small change is not full integration-page visual sign-off. |
| D representative trainer portal — `pages/trainer/index.tsx` | Accessible scoped trainee table, named progress and useful assignment empty states. Existing assigned-work API and authorization checks unchanged. |
| Tests — `scripts/__tests__/admin-learning-ux.test.cjs` | Regression coverage for archive/search/reset/routes, report ranking under search, email detail/error states without sending, and assigned trainer records. Test fixtures are confined to tests. |

The React review checklist informed reuse of existing Mantine primitives, native link/button semantics, named scroll regions and preservation of server authorization. No dependency, `.env`, API, database or backend policy changes were made in this checkpoint.

Rendered QA: after user authorization, Brave exposed a `Fiona Solutions` window. Screenshot capture timed out; refreshing the selected window and retrying also timed out. Per computer-use recovery guidance, further screenshot retries stopped. User screenshots were requested as an alternative. **No signed-in page, mobile breakpoint, keyboard focus trap or pixel layout is marked visually verified.** C2/C4, remaining C3/D pages, course details/content navigation and Stage E remain open. Implementation must not be described as all-module completion.

### Checkpoint verification results — 21 October 2026

| Check | Actual result |
| --- | --- |
| Typecheck | Passed initially and again after the final build's generated type-path changes were restored. |
| Production build | Passed, including final source after lint corrections, using `FIONA_BUILD_DIR=.next-ui-audit`. Default `.next` output was not overwritten. |
| Main Jest | 12 suites / 49 tests passed. |
| Full admin Jest | 9 suites passed; new learning-UX suite initially had one test-harness failure (64 passed / 1 failed overall). Mantine 6 uses a wrapper combobox and mouse-down option selection; test corrected against the installed implementation. Final focused rerun: all 6 learning-UX tests passed, including checkbox and row selection with no automatic mutation. Other admin suites were unchanged after their successful run. |
| Shared UI/navigation focused run | 3 suites / 28 tests passed before adding the sixth learning-UX regression. |
| Edited frontend files ESLint | Passed with no errors or warnings after local corrections; no repository-wide autofix. |
| Edited implementation/test formatting | Passed; final test edit formatted with the existing Prettier config. |
| Repository lint | Failed: 66,265 errors / 24 warnings; large existing formatting/style backlog remains outside this checkpoint. |
| Combined `npm test` | Stops at Prettier: 385 files reported. Typecheck, lint and both Jest configurations were therefore run independently. |
| Dashboard contract / design tokens / import boundaries | Passed: all 16 labels/links/count fallbacks, contrast/focus/reduced-motion token checks, and 427-source boundary scan. |
| Whitespace diff | Passed. |
| Actual rendered review | Blocked by screenshot-service timeouts; not passed or simulated. |

Local command logs are under ignored `.runtime/ui-premium-*.log`. `tsconfig.json` and `next-env.d.ts` were restored to the normal development type paths, with no final content diff. No backend test run is claimed because this checkpoint changed no backend code. Next checkpoint needs actual screenshots/browser access and a confirmed trusted Super Admin role/permission mapping before security-sensitive design sign-off.

Scope: existing Next.js Pages Router LMS and App Router CRM. Keep Mantine 6, existing CRM primitives, URLs, role navigation, data fetching and mutation contracts. No backend or database changes.

## Findings (source inspection, not a signed-in browser audit)

- `theme/index.ts`, `styles/global.css`, `styles/fiona-system.css`, `styles/admin-shell.module.css` and `app/globals.css` compete over typography, control sizes, colors and radii. Global `!important` serif headings override component intent; labels drop to 11px.
- Mantine buttons, custom CRM buttons and shell overrides have different focus rings, sizing, gradients and hover movement. Reduced motion only covers some buttons.
- `AdminLayout` ignores its breadcrumbs and repeats page headings in some consumers. `FionaLayout` has a fixed 260px sidebar and fixed-width search at narrow widths.
- Lists mix unlabeled spinners, plain empty text and inconsistent error/retry layouts. Tables have inconsistent spacing and horizontal overflow behavior.
- Mantine dialogs already provide focus management. The CRM `ConfirmDialog` lacks a focus trap, accessible title association and focus restoration. Browser confirmation dialogs remain in several legacy account actions.
- Notification helpers have no shared duration policy; CRM toasts nest a dismiss button inside a button-like container.

## Inventory and migration order

| Layer | Existing files / consumers | Migration |
| --- | --- | --- |
| Foundations | `theme/index.ts`, global/fiona-system/admin-shell CSS, `app/globals.css` | Shared semantic CSS tokens, typography, controls, focus, motion and responsive spacing |
| Layout/header | `layouts/admin-layout.tsx`, `layouts/root.tsx`, `components/FionaLayout.tsx`, admin/root headers; CRM `shell/Topbar` and AppShell | Reusable PageHeader, breadcrumbs, responsive layout; preserve navigation |
| Metrics | `admin/DashboardOverview`, `CrmDashboard`, `DashboardAlerts`; admin/dashboard, analytics, reports | Reusable finite-count metric card; shared card defaults; preserve metric definitions |
| Directories | trainers, trainee-directory, `TraineeList`, `DirectoryStatusTabs`, `UserStatusFilter`, profile panels | Shared search, badges, loading/error/empty states; keep Search/Add and status controls |
| Tables | batches, training-batches, training-programs, users-roles, email-logs, analytics, dashboard, zoom, crm; trainer/index; EnrolledBy, BulkEnrollment, TraineeManagement | Shared Mantine table defaults plus accessible overflow wrapper, starting with batches |
| Forms | trainees/create-user, trainers/create, import-users, manage-user, settings, templates, profile; TraineeProfileFields, TrainerProfileDetails, FileField, AddNewModuleForm, EditModule | Shared input/label/error/required styles; reusable fieldset; preserve existing validation rules |
| Async states | TraineeList, UserActivity, TraineeAttendance, TraineeProfilePanel, DashboardAlerts, AssignmentWarnings, AdminGlobalSearch | Shared skeleton/empty/error components; loading text announced once; errors with retry |
| Dialogs | Mantine provider, UploadAttachmentModal, EditModule, training-program detail; CRM ui/ConfirmDialog | Shared defaults; CRM native dialog focus containment, cancel-first focus and restoration |
| Notifications | `lib/notify.tsx`, CRM NotificationToaster/NotificationBell | Consistent semantic intent, duration, labels and keyboard-safe actions |
| Other LMS pages | index, dashboard, my-training, profile, reports, training-certificate-request, trainer/index, training-program/[id], video/[trainingProgramId], lesson/[lessonId], progress/[trainingProgramId], 500, unauthorized; admin index/dashboard/analytics/batches/training-batches/crm/email-center/email-logs/enrollments/settings/slack/templates/zoom/users-roles/upload-file/create-training-program/training-programs/*/trainers/*/trainees/* | Foundation inheritance first; preserve specialized content and interactions |
| CRM workspace pages | leads, pipeline, learners and detail, enrollments and detail, batches and detail, calendar, records/[id], inbox, cases, campaigns, agents, reports, settings and admin catalog/integrations | Shared token and primitive migration, not separate page redesigns |

## Design contract

- Sans-serif application text and headings. 12px minimum auxiliary text in shared components; body 14–16px, labels 14px; headings 20/24/30px. Legacy CRM `font-serif` application headings now use the same sans-serif family.
- Spacing scale: 4, 8, 12, 16, 24, 32, 48px. Controls 40px minimum, 44px on coarse pointers. Radii: 8px controls, 12px cards, 16px dialogs. Restrained elevation only.
- Brand blue uses a dark accessible shade on white; semantic success/warning/error colors retain distinct meaning. Status always has text, never color alone.
- Focus-visible outline applies to every interactive element. No hover translation required to understand state. Reduced motion suppresses nonessential animations throughout both routers.
- Mantine is the default for new LMS UI. Existing CRM components use the same CSS tokens; do not add another library. Keep native form labels and Mantine error associations; do not invent validation constraints.
- Breakpoints: 36/48/62/75/88em (Mantine xs/sm/md/lg/xl). Shared page layout collapses at 48em. Tables scroll inside labeled, keyboard-focusable regions rather than forcing viewport overflow.

## Verification and limitations

Implementation and command results are recorded below after migration. Source inspection cannot establish WCAG conformance. Signed-in desktop/mobile, zoom, screen-reader and real keyboard flows still require browser verification. Legacy page-local styles and specialized editors should be migrated incrementally rather than overwritten globally.

## Implemented coverage

- `components/ui/PageHeader.tsx`: shared h1, responsive actions, working breadcrumb navigation. Adopted by AdminLayout and FionaLayout, covering their consumers without changing page URLs or permissions.
- `components/ui/MetricCard.tsx`: dashboard's 16 metrics share one presentation and finite-value fallback; descriptions remain visible on every screen size, not hover-only tooltips.
- `components/ui/Patterns.tsx`: SearchField, FilterToolbar, DataTable, StatusBadge, FormSection, LoadingState, ErrorState and EmptyState. Explicitly adopted in trainer/trainee directories, batches, trainee profile fields, profile panels, attendance and activity history. Mantine Button remains the reusable button primitive, configured centrally rather than wrapped unnecessarily.
- Theme defaults apply across all Mantine cards, forms, validation messages, tables, tabs, dialogs and notifications. Shared CSS is imported by both routers; Tailwind's semantic colors and shadows now resolve to the same tokens, including opacity variants.
- Admin navigation uses a focus-managed Mantine Drawer on narrow screens, preserving every navigation item and its order. Learner/trainer shell reflows on mobile. Shared headers have skip links; the account menu has a real button trigger.
- Browser confirmations for block/unblock, account deletion, trainee holds, legacy CRM deletion, Slack configuration/rules, Interakt key clearing, chat deletion, campaign triggers and calendar deletion now use `confirmAction` and Mantine's focus management. Both router shells provide the modal context. Mutation payloads and validation rules are unchanged. CRM ConfirmDialog uses the native modal dialog for containment, cancel-first focus, Escape, restoration, busy state and inline retryable errors.
- LMS notifications use persistent errors, 5-second success/info and 8-second warnings with caller overrides preserved. CRM event toasts retain their persistent bell history and now have separate native Open/Dismiss buttons and a polite live region.
- Removed competing shell-wide heading/control `!important` overrides. Global reduced-motion rules cover both routers; text/status token contrast and visible input borders have automated checks.

## Adoption rules and remaining audit findings

- New LMS pages should pass title/subtitle/actions to AdminLayout instead of duplicating an h1. Use SearchField with a required accessible name and DataTable with a descriptive label. Keep table structure, selection and sorting in the page.
- Use FormSection for related fields; retain existing Mantine `label`, `required`, `description` and `error` props. Shared presentation does not add new validation rules.
- Shared theme inheritance is not a claim that every page has been individually redesigned. Specialized CRM boards, timeline editors, rich-text/media views and legacy inline styles remain in place. Existing table pages inherit typography/spacing; the explicit overflow-wrapper migration starts with batches.
- Remaining page-specific audit work: remove duplicated headings in older bulk-management screens, migrate legacy table wrappers, review tiny page-local CRM labels and chart colors, and review placeholder header actions/counts against real notification requirements. These are documented rather than guessed or linked to new APIs.
- Test native focus trapping and drawer navigation in a real signed-in browser at 320/768/1440px, 200% zoom, keyboard-only and reduced-motion settings. JSDOM tests verify names, decisions and focus restoration, but not native browser trapping or pixel layout.

## Verification results

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed after the final CRM confirmation migration |
| Production build | Passed with `FIONA_BUILD_DIR=.next-ui-audit`; final source compiled, type validation and static generation completed. Existing build configuration skips lint, so lint was run independently. |
| Main Jest suite | 12 suites / 49 tests passed |
| Admin regression suite | Initial run: 56 passed, one save-message selector failed after empty states gained status announcements. Selector corrected to assert the actual success announcement. Focused rerun: 3 suites / 28 tests passed, including mobile navigation. |
| CRM provider and shared UI rerun | 2 suites / 15 tests passed, including native dialog naming/restoration, safe cancellation, inline retry errors and App Router modal context |
| Shared component lint | `components/ui`, `lib/confirm-action.tsx` and `theme/index.ts` passed |
| Repository lint | Ran after removing the duplicate `react-app/jest` plugin configuration; still fails with 70,394 errors / 30 warnings across the repository, dominated by line endings and formatting. No broad autofix applied. |
| Combined `npm test` | Stops at existing formatting issues in 351 files; independent lint, typecheck and Jest checks were run separately |
| Dashboard contract script | Passed: four sections, 16 exact metrics, valid links, formatted counts, zeros and nonfinite fallbacks |
| Shared token script | Passed: text/semantic colors at least 4.5:1 on white; input borders at least 3:1; focus and reduced-motion rules present |
| Frontend boundary script | Passed: 426 source files; no backend-package, secret or sibling-project imports |
| Whitespace diff check | Passed |

Production build uses `.next-ui-audit` so it does not overwrite the running development server's `.next` output. Build-generated type-path changes are removed from the normal development configuration after verification. Backend tests were not rerun: this migration changes frontend presentation only, with no FastAPI or schema edits.

## Dashboard-only composition — 21 October 2026

This checkpoint follows the newer, narrower Dashboard brief. The earlier application-wide work above was already present. This iteration changes `/admin` and its presentation dependencies only, not other LMS modules.

### Inventory and decisions

| Existing surface | Dashboard migration |
| --- | --- |
| `pages/admin/index.tsx` | Keep authenticated server-side overview request; compose compact hero, people metrics, operations summaries, CRM and attention sidebar. |
| `DashboardOverview` / `MetricCard` | Preserve all 16 metric names and descriptions. Eight icon-led people cards; denser batch/course summaries. Opt-in unavailable handling leaves other MetricCard consumers unchanged. |
| `CrmDashboard` | Keep query key, request options, freshness, retry policy and actions. Replace nested generic cards with a metric strip, stage bars, accessible temperature ring and support summary. |
| `DashboardAlerts` | Keep both independent queries and every record destination. Use compact timeline-style links, matching loading skeletons, independent retries and explicit unknown counts. |
| `AdminLayout` / `AdminSideNav` / `Logo` | Opt-in dashboard appearance only: warm canvas, midnight navigation, existing on-dark brand asset, Lucide icons, active route and light focus indicators. Default consumers retain their appearance. |

The API exposes lead stages and temperatures, not Email/Phone/WhatsApp/Facebook source aggregates or historical enrollment series. No source chart or trend was invented. Course categories overlap, so they remain independent counts, not a misleading part-to-whole chart. Temperature ring totals describe the sum of classified temperatures, not an assumed conversion rate.

### Visual and interaction contract

- Midnight `#13213b`, light canvas `#f7f8fa`, indigo `#4255c9`, neutral ink/muted text, restrained emerald/amber/rose semantics. Reuse application typography, Mantine controls, existing providers and Lucide dependency; no added package.
- Compact editorial hero with actual active-trainee and running-batch highlights. Period is read-only because no historical filtering API exists. Snapshot date is deterministic UTC.
- Cards have consistent icon containers, tabular numerals, fine borders and restrained hover elevation. Dashboard-local container queries adapt the composition at 1050, 780, 540 and 300px content widths; the existing mobile navigation drawer stays intact.
- One page h1; section headings and named chart summaries; visible keyboard focus; reduced-motion suppression; text legends ensure meaning does not rely on color or hover.
- Actual zero displays `0`. Missing, blank, negative, nonfinite or malformed counts display `Unavailable`. Loading does not fabricate zero measurements. Unknown distributions are not plotted; successful stale CRM results remain visible with a refresh error.
- No new write action, toast, filter or confirmation was added because this dashboard's actions are navigation and read-only refresh/retry.

### Preserved metrics, APIs and navigation

- Trainee: Total Trainees, Active Trainees, Enrolled This Month, Expiring This Month.
- Trainer: Total Trainers, Active Trainers, Assigned Trainers, Unassigned Trainers, including the existing provisional marker.
- Batch: Total Batches, Ongoing Batches, Upcoming Batches, Completed Batches.
- Course: Total Courses, Live Courses, Currently Running Courses, Upcoming Courses. Archived Courses is not rendered.
- CRM: Total leads, Hot leads, Pending approvals, Open cases, all five existing pipeline stages, Hot/Warm/Cold and overdue support cases.
- All expiry, unassigned-trainer, upcoming-batch and overdue-follow-up alert groups, counts, record links and bounded-result notes remain.
- Server request: `/api/lms/admin/dashboard`; browser requests: `/api/admin/dashboard-alerts`, `/admin/lead-management/api/summary`, `/admin/lead-management/api/dashboard-alerts`. sign-in wrapper, `admin:dashboards` authorization, query keys/options and backend calculations unchanged.
- Sidebar retains all 15 links in their original groups/order, with Collapse last. No global Create User control, fake notification, placeholder search or nonfunctional action added.

### Exact files changed in this dashboard iteration

1. `pages/admin/index.tsx`
2. `components/admin/DashboardOverview.tsx`
3. `components/admin/DashboardOverview.module.css`
4. `components/admin/CrmDashboard.tsx`
5. `components/admin/DashboardAlerts.tsx`
6. `components/ui/MetricCard.tsx`
7. `components/AdminSideNav.tsx`
8. `components/Logo.tsx`
9. `layouts/admin-layout.tsx`
10. `styles/admin-shell.module.css`
11. `components/admin/CrmDashboard.test.tsx`
12. `scripts/__tests__/admin-navigation.test.cjs`
13. `scripts/__tests__/admin-improvements.test.cjs`
14. `scripts/check-dashboard.cjs`
15. `docs/ui-ux-audit.md`

No `.env`, package/dependency, backend, API, database or schema edits. Existing unrelated worktree changes were preserved.

### Dashboard verification / visual QA report

- Main Jest: 12 suites / 51 tests pass, including real response mapping, valid links, progress percentages, loading, retry, zero, unavailable and long counts. Test fixtures are confined to tests, never production data.
- TypeScript: initial `npm run typecheck` passed; final production build's type validation also passed.
- Contract and palette: all 16 labels, destinations, number formatting, zeros, ten invalid-count variants, missing metric groups, text/chart contrast, focus and reduced motion pass. Shared-token check passes; frontend boundary check passes for 427 source files.
- Existing development frontend responds at `http://localhost:3001/admin` with HTTP 307 when unauthenticated. Existing backend `/health/live` returns HTTP 200. Backend dashboard, frontend LMS alerts and CRM summary reject unauthenticated requests with HTTP 401.
- No additional service was started: frontend launch encountered occupied port 3001, then the existing server was checked. The checked-in backend venv launcher points at a missing Python executable, but an existing backend is already healthy. No environment repair was attempted in this UI-only scope.
- **Visual QA not passed:** Brave's uniquely identified `Fiona Solutions - Brave` window was found with the user's inspection permission. Native capture failed with `computer-use request timed out: get_window_state`; refreshed selection and one retry failed identically. Browser connector inventory was empty. Per the computer-use skill's recovery rule, further input/capture attempts stopped. No screenshot was captured and no unrelated window was inspected.
- Signed-in real-data rendering, first viewport, full-page scroll, 320/768/1440px layouts, collapsed/mobile navigation, 200% zoom, keyboard flows and runtime console are therefore **unverified in a real browser**. JSDOM and source checks are not substitutes for those checks or a WCAG-conformance claim. No session extraction, auth bypass, production seed data, deployment or push was used.

### Final dashboard command results

| Check | Result |
| --- | --- |
| Final isolated production build | Passed, exit 0; compile, type validation, static generation and tracing completed. `.next-ui-audit` kept separate from development output. Existing `_app.getInitialProps` static-optimization warning remains. |
| Final standalone typecheck | Passed after restoring normal development type paths; exit 0. |
| Main Jest | 12 suites / 51 tests passed. |
| Full admin suite | 9 suites passed, one failed: 67 tests passed, one CRM-shell dialog-close timeout. No unrelated production code was changed for this failure. |
| Targeted final rerun | CRM shell and improvements suites: 2 suites / 12 tests passed, including the previously timed-out confirmation and final dashboard alert states. This supports a timing-sensitive failure, not a claim that the first full run was green. |
| Focused lint | All nine changed TSX files passed with zero errors. One existing `react-hooks/exhaustive-deps` warning remains in AdminLayout's authorization effect; auth behavior intentionally preserved. Final alert-component lint also passed. |
| Focused formatting / whitespace | Changed source, CSS and test files pass Prettier; scoped `git diff --check` passes. |
| Dashboard contract / contrast | Passed, including accessible amber/emerald/neutral count badges; all 16 counts distinguish unavailable from zero. |
| Shared design tokens / source boundaries | Passed; 427 frontend source files checked. |

Build-generated `tsconfig.json` and `next-env.d.ts` type-path edits were restored to the normal `.next` development paths. Logs are in ignored `.runtime/dashboard-*.log`. No new dependencies or changes to the backend were required. The React review skill informed the opt-in shared component changes, accessible chart summaries and reduced-motion correction. The computer-use skill's bounded recovery rule is why live visual QA is explicitly left pending rather than claimed complete.
