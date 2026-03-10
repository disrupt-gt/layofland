# Task Log — LOTL Speed Dashboard v2

Tracks completed tasks with updates and learnings.

---

## Format

Each completed task entry:

```
### [TASK-ID] Task Title
**Status**: Completed | **Date**: YYYY-MM-DD
**Files changed**: list of files
**Summary**: What was done
**Learnings**: Key insights, gotchas, or decisions made during implementation
```

---

## Completed Tasks

### [P1-01→09] Drop old tables + create 8 new tables in Supabase
**Status**: Completed | **Date**: 2026-03-09
**Files changed**: Supabase migration `drop_old_tables_and_create_speed_dashboard_schema`
**Summary**: Applied single migration that dropped all 19 v1 tables and created 8 new v2 tables (ventures, repos, engineers, sync_runs, pr_metrics, deployments, monthly_engineer_scores, monthly_venture_scores) with all indexes, constraints, and foreign keys.
**Learnings**: Combined all table creation into a single migration with CASCADE drops for clean slate. Verified via `list_tables` that all 8 tables exist with correct structure.

---

### [P1-10,11] Write Docker init SQL files
**Status**: Completed | **Date**: 2026-03-09
**Files changed**: `db/init/001-schema.sql`, `db/init/002-dev-seed.sql`
**Summary**: Replaced old v1 schema (19 tables) with new v2 8-table schema SQL. Created comprehensive dev seed data with 3 ventures, 6 repos, 8 engineers, 3 sync runs, ~30 PR metrics, ~15 deployments, monthly scores for 2 months. Removed old `002-targets.sql` and `003-dev-seed.sql`.
**Learnings**: Seed data should include unmerged PRs (NULL pr_merged_at) to test edge cases. Include multiple months to test trend computation.

---

### [P1-12→15] Scaffold Next.js frontend
**Status**: Completed | **Date**: 2026-03-09
**Files changed**: `frontend/` (entire project scaffold)
**Summary**: Scaffolded Next.js with App Router, TypeScript, Tailwind, shadcn/ui (9 components manually created), Recharts. Set up Supabase auth (client + server helpers, middleware, login page, callback route). Configured redirect to `/ventures`.
**Learnings**: `npx shadcn add` may not work in all environments. Manually creating shadcn/ui components using the v3 patterns (unified radix-ui package, data-slot attributes) works reliably. Need to ensure `radix-ui` package is installed as a single dependency.

---

### [P1-16→28,33,34] Scaffold NestJS backend
**Status**: Completed | **Date**: 2026-03-09
**Files changed**: `backend/` (entire project scaffold)
**Summary**: Scaffolded NestJS with Prisma 7, 8 model schema, PrismaModule/PrismaService, health endpoint, SupabaseAuthGuard (JWT via jsonwebtoken), ApiKeyGuard (venture lookup via Prisma), CurrentUser decorator. Configured main.ts with `/api` prefix, CORS, ValidationPipe.
**Learnings**:
- **Prisma 7 breaking change**: `url` property removed from datasource block in `schema.prisma`. Must use `prisma.config.ts` for database URL. Without this fix, `prisma generate` fails with P1012 error.
- Auth guard uses `jsonwebtoken` directly (not Supabase SDK) for simpler JWT verification.
- ApiKeyGuard queries `ventures` table directly via Prisma.

---

### [P1-35→39] Docker Compose + env files + gitignore
**Status**: Completed | **Date**: 2026-03-09
**Files changed**: `docker-compose.yml`, `.gitignore`, `backend/.env.example`, `frontend/.env.example`
**Summary**: Updated Docker Compose (removed minio/storage, added SUPABASE_JWT_SECRET env var). Updated .gitignore with node_modules, build outputs, coverage, IDE files. Both `.env.example` files updated with v2 variables.
**Learnings**: Don't include minio/storage for v2 — we're using Supabase managed storage. Docker Compose for dev uses local Postgres; production uses Supabase managed DB.

---

### [P2-01] Create shared TypeScript types
**Status**: Completed | **Date**: 2026-03-09
**Files changed**: `backend/src/common/types/index.ts`
**Summary**: Created shared TypeScript types for all API modules — VentureResponse, EngineerSummaryResponse, LeaderboardEntryResponse, IngestPayload, IngestResultResponse, RegisterVentureInput/Response, MonthlyEngineerScoreResponse, MonthlyVentureScoreResponse. Added utility functions `generateSlug()` and `generateApiKey()`.
**Learnings**: Prisma 7 changed Decimal import path. Use `import type { Prisma } from '@prisma/client'` with `type Decimal = Prisma.Decimal` instead of importing from `@prisma/client/runtime/library.js`.

---

### [P2-02→10] VenturesModule
**Status**: Completed | **Date**: 2026-03-09
**Files changed**: `backend/src/ventures/ventures.service.ts`, `ventures.service.spec.ts`, `ventures.controller.ts`, `dto/create-venture.dto.ts`, `ventures.module.ts`
**Summary**: Full CRUD for ventures — `create()` with slug/API key generation, `findAll()` for listing, `findBySlug()` for detail view. Controller with SupabaseAuthGuard on all routes. 8 unit tests passing.
**Learnings**: NestJS with `moduleResolution: nodenext` requires `.js` extensions in all imports. Jest needs `moduleNameMapper: { "^(\\.{1,2}/.*)\\.js$": "$1" }` to resolve .js to .ts in tests.

---

### [P2-12→27] IngestModule
**Status**: Completed | **Date**: 2026-03-09
**Files changed**: `backend/src/ingest/ingest.service.ts`, `ingest.service.spec.ts`, `ingest.controller.ts`, `dto/ingest-payload.dto.ts`, `ingest.module.ts`
**Summary**: Full ingest pipeline — `processIngest()` creates sync_run, upserts repos/engineers/PRs/deployments, updates status. `registerVenture()` for open registration. IngestController with ApiKeyGuard for ingest, unauthenticated for register. 13 unit tests passing.
**Learnings**: Scoring should be best-effort after ingest — wrapped in try/catch so ingest succeeds even if scoring fails. IngestPayloadDto uses class-validator with `@ValidateNested({ each: true })` and `@Type()` for nested array validation.

---

### [P2-28→36] ScoringService
**Status**: Completed | **Date**: 2026-03-09
**Files changed**: `backend/src/ingest/scoring.service.ts`, `scoring.service.spec.ts`, `ingest.service.ts`, `ingest.module.ts`
**Summary**: Percentile-based composite scoring engine. `computeMonthlyScores()` aggregates PR metrics per engineer, computes percentiles within venture, assigns composite score and rank. `computeVentureScores()` aggregates engineer scores to venture level. `computeAllScores()` convenience wrapper. Wired into IngestService — triggered after successful ingest. 24 unit tests for scoring + 2 integration tests in ingest spec.
**Learnings**: Composite formula: `(100 - pctl_coding) * 0.2 + (100 - pctl_cycle) * 0.2 + (100 - pctl_lead) * 0.2 + pctl_throughput * 0.2 + pctl_deploy * 0.2`. Lower times = better (inverted). Percentile formula: `(count_below + 0.5 * count_equal) / total * 100`.

---

### [P2-38→46] Leaderboard + Engineers modules
**Status**: Completed | **Date**: 2026-03-09
**Files changed**: `backend/src/leaderboard/leaderboard.service.ts`, `leaderboard.service.spec.ts`, `leaderboard.controller.ts`, `leaderboard.module.ts`, `backend/src/engineers/engineers.service.ts`, `engineers.service.spec.ts`, `engineers.controller.ts`, `engineers.module.ts`
**Summary**: LeaderboardService queries ranked engineers with month/venture filtering. EngineersService provides profile with per-venture breakdown and monthly history. Both controllers use SupabaseAuthGuard. 9 + 8 = 17 unit tests passing.
**Learnings**: Group-by logic for venture breakdown is done in application code since Prisma doesn't support complex groupBy with joins. Leaderboard sorts by composite_score DESC with rank from the monthly_engineer_scores table.

---

### [P2-47→48] Wire AppModule + verify build and tests
**Status**: Completed | **Date**: 2026-03-09
**Files changed**: `backend/src/app.module.ts`
**Summary**: Imported VenturesModule, IngestModule, LeaderboardModule, EngineersModule into AppModule. `nest build` passes clean. `npm test` — 62 tests passing across 5 spec files. E2E tests deferred (need running database).
**Learnings**: All modules use PrismaModule which is global, so no need to import PrismaModule in each feature module. ScoringService lives inside IngestModule since it's tightly coupled to the ingest flow.

---

### [P3-01→10] Claude Code Plugin — /lotl-sync
**Status**: Completed | **Date**: 2026-03-09
**Files changed**: `plugin/lotl-sync/SKILL.md`, `plugin/lotl-sync/.lotl-config.example.json`
**Summary**: Created the `/lotl-sync` Claude Code skill file — an 8-step instructional document that guides Claude Code through syncing GitHub data to the LOTL backend. Covers: config file reading, venture registration (first-time setup with API key generation), `gh api` calls for org members/merged PRs/commits/releases, metric computation (coding_time, cycle_time, lead_time with edge case handling), payload assembly, and POST to `/api/ingest`. Includes error handling guidance and summary output format.
**Learnings**:
- Skill files are instructional markdown, not executable code. They guide Claude Code step-by-step using bash commands.
- `gh api --paginate` handles GitHub pagination automatically via Link headers.
- First commit per PR requires one API call per PR (`/pulls/{n}/commits?per_page=1`) — can be slow for repos with many PRs.
- Negative coding times can occur when commits are force-pushed after PR creation — handle by clamping to 0.
- Config file (`.lotl-config.json`) should be gitignored since it contains the API key.

---

### [P4-02→09] API client + Layout shell
**Status**: Completed | **Date**: 2026-03-10
**Files changed**: `frontend/src/lib/api/client.ts`, `ventures.ts`, `leaderboard.ts`, `engineers.ts`, `frontend/src/components/layout/app-shell.tsx`, `nav-links.tsx`, `frontend/src/app/layout.tsx`
**Summary**: Created authenticated API fetch wrapper with Supabase JWT injection. Built API functions for ventures (list/get/create), leaderboard (get with filters), engineers (profile). Created AppShell with sidebar navigation (Ventures, Leaderboard links) and responsive mobile header. Updated root layout to wrap all pages in AppShell.
**Learnings**: API client uses browser Supabase client for session access — pages that fetch data need to be client components or delegate to client components.

---

### [P4-10→12] Shared metric components
**Status**: Completed | **Date**: 2026-03-10
**Files changed**: `frontend/src/components/metrics/metric-card.tsx`, `metrics-grid.tsx`, `monthly-chart.tsx`
**Summary**: MetricCard with value, unit, trend arrow (supports invertTrend for time metrics where lower=better). MetricsGrid renders 5 MetricCards (Coding Time, Cycle Time, Lead Time, PR Throughput, Deployments). MonthlyChart uses Recharts LineChart with 5 colored lines, empty state handling, and responsive container.
**Learnings**: Recharts v3 works with React 19. Use `connectNulls` on Line components to handle null metric values gracefully in charts.

---

### [P4-13→15, P4-18→20] Ventures pages
**Status**: Completed | **Date**: 2026-03-10
**Files changed**: `frontend/src/components/ventures/venture-card.tsx`, `venture-form.tsx`, `frontend/src/app/ventures/page.tsx`, `ventures-list.tsx`, `frontend/src/app/ventures/[slug]/page.tsx`, `venture-detail.tsx`
**Summary**: VentureCard displays venture name, org, counts, and 5 latest metrics as badges. VentureForm with inline card for creating ventures. Venture Overview page with responsive grid. Venture Detail page with 3 tabs (Overview with MetricsGrid+MonthlyChart, Repos table, Engineers table with rank+trend). Server component pages delegate to client components for data fetching.
**Learnings**: Next.js 16 uses `params: Promise<{ slug: string }>` (async params pattern). Server components can't use Supabase browser client — delegate to client components for data fetching.

---

### [P4-17, P4-21→23] Leaderboard page
**Status**: Completed | **Date**: 2026-03-10
**Files changed**: `frontend/src/components/leaderboard/rank-badge.tsx`, `leaderboard-filters.tsx`, `leaderboard-table.tsx`, `frontend/src/app/leaderboard/page.tsx`
**Summary**: RankBadge with trend arrow (green=improved, red=dropped). LeaderboardFilters with month selector (last 12 months) and venture filter (loads from API). LeaderboardTable with 9 sortable columns using client-side sort. Leaderboard page as client component with filter state driving refetches. Full loading skeleton and error handling.
**Learnings**: Client-side sorting with `useMemo` is fine for leaderboard tables (typically <100 rows). Sort null values to end for better UX.

---

### [P4-16, P4-24→25] Engineer Profile page
**Status**: Completed | **Date**: 2026-03-10
**Files changed**: `frontend/src/components/engineers/engineer-table.tsx`, `profile-header.tsx`, `frontend/src/app/engineers/[username]/page.tsx`
**Summary**: EngineerTable with sortable columns (avatar, username, display name, composite score, rank, throughput). ProfileHeader with large avatar, display name, GitHub link, venture name, excluded badge. Engineer Profile page with MonthlyChart trends, monthly scores table, and per-venture breakdown cards. Uses `React.use()` for params unwrapping.
**Learnings**: `React.use()` can unwrap Promise params in client components (alternative to `await` in server components). Group-by venture breakdown is done client-side from flat monthly_scores array.

---

### [P4-26→28] Polish (loading, empty, errors)
**Status**: Completed | **Date**: 2026-03-10
**Files changed**: `frontend/src/app/global-error.tsx`
**Summary**: All pages include loading skeletons, empty states, and error handling built directly into the page components by the agents. Added global-error.tsx to fix Next.js 16 prerendering error with `_global-error` page. Build passes clean with all 8 routes.
**Learnings**: Next.js 16 requires an explicit `global-error.tsx` — without it, the default prerender of `/_global-error` fails with `workUnitAsyncStorage` invariant error when the root layout uses client components.

---

### [P5-01,02] CI Pipeline
**Status**: Completed | **Date**: 2026-03-10
**Files changed**: `.github/workflows/ci.yml`
**Summary**: Created GitHub Actions CI workflow with 2 parallel jobs: backend (npm ci, prisma generate, lint, test, build on Node 22) and frontend (npm ci, lint, build on Node 22). Uses npm caching via cache-dependency-path. Frontend test step skipped (vitest not configured yet).
**Learnings**: Prisma generate must run before lint/test/build since the generated client is imported by other modules. With Prisma 7's config.ts approach, DATABASE_URL isn't needed for generate.

---

### [P5-03→05] Dockerfiles + Production Compose
**Status**: Completed | **Date**: 2026-03-10
**Files changed**: `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.prod.yml`
**Summary**: Created multi-stage Dockerfiles for both apps. Backend: 3 stages (deps with prisma generate, builder with nest build, runner with node dist/main). Frontend: 3 stages (deps, builder with NEXT_PUBLIC_* build args, runner with npm start). Production compose has frontend + backend only (no local postgres — uses Supabase managed DB).
**Learnings**: Prisma 7 needs both `prisma/` directory and `prisma.config.ts` copied into the deps stage. Next.js NEXT_PUBLIC_* vars must be available at build time as ARGs, not just runtime ENV.

---

### [P5-06] Responsive Design Polish
**Status**: Completed | **Date**: 2026-03-10
**Files changed**: 10 frontend files (app-shell, nav-links, metrics-grid, venture-detail, leaderboard page/table/filters, engineer page/table, profile-header)
**Summary**: Added responsive breakpoints across all pages — mobile-first Tailwind classes. Key changes: overflow-x-auto on all data tables, responsive grids (1→2→3→5 cols), stacked filters on mobile, smaller avatars/headings on mobile, full-width selects on mobile, mobile nav bar with horizontal scrolling.
**Learnings**: Tables with 9+ columns need horizontal scroll wrappers on mobile. Use `whitespace-nowrap` on table headers to prevent awkward wraps. Profile layout should stack vertically on mobile (flex-col + items-center).

---

### [P5-07] Lint + Test Suite Fixes
**Status**: Completed | **Date**: 2026-03-10
**Files changed**: `backend/eslint.config.mjs`, `backend/src/auth/api-key.guard.ts`, `auth.guard.ts`, `decorators/current-user.decorator.ts`, `ingest/ingest.controller.ts`, `main.ts`, `frontend/src/components/layout/nav-links.tsx`, `metrics/metric-card.tsx`
**Summary**: Fixed 51 backend lint errors + 2 frontend warnings. Backend: disabled unsafe-any rules for test files, added proper type annotations to auth guards (getRequest<Record<string, unknown>>()), fixed floating promise in main.ts. Frontend: removed unused imports (BarChart3, cn).
**Learnings**: NestJS request objects need explicit typing via `getRequest<Record<string, unknown>>()` to satisfy strict ESLint. Test files should have relaxed unsafe-any rules since mocks inherently use any types. Final results: 62 tests passing, 0 lint errors across both apps.
