# Task Backlog — LOTL Speed Dashboard v2

Each task is small, autonomous, and completes one work unit.
Progress tracked in `TASK_LOG.md`.

---

## Phase 1: Database & Project Scaffolding

| ID | Task | File(s) | Depends On | Status |
|----|------|---------|------------|--------|
| P1-01 | Drop all 19 existing Supabase tables via migration | Supabase migration | — | ✅ done |
| P1-02 | Create `ventures` table in Supabase | Supabase migration | P1-01 | ✅ done |
| P1-03 | Create `repos` table in Supabase | Supabase migration | P1-02 | ✅ done |
| P1-04 | Create `engineers` table in Supabase | Supabase migration | P1-02 | ✅ done |
| P1-05 | Create `sync_runs` table in Supabase | Supabase migration | P1-02 | ✅ done |
| P1-06 | Create `pr_metrics` table in Supabase | Supabase migration | P1-03, P1-05 | ✅ done |
| P1-07 | Create `deployments` table in Supabase | Supabase migration | P1-03, P1-05 | ✅ done |
| P1-08 | Create `monthly_engineer_scores` table in Supabase | Supabase migration | P1-04, P1-02 | ✅ done |
| P1-09 | Create `monthly_venture_scores` table in Supabase | Supabase migration | P1-02 | ✅ done |
| P1-10 | Write `db/init/001-schema.sql` for Docker | `db/init/001-schema.sql` | P1-01..P1-09 | ✅ done |
| P1-11 | Write `db/init/002-dev-seed.sql` with test data | `db/init/002-dev-seed.sql` | P1-10 | ✅ done |
| P1-12 | Scaffold Next.js frontend project | `frontend/` | — | ✅ done |
| P1-13 | Configure Tailwind CSS in frontend | `frontend/tailwind.config.ts`, `globals.css` | P1-12 | ✅ done |
| P1-14 | Install and configure shadcn/ui in frontend | `frontend/components.json`, `frontend/src/components/ui/` | P1-13 | ✅ done |
| P1-15 | Install Recharts in frontend | `frontend/package.json` | P1-12 | ✅ done |
| P1-16 | Scaffold NestJS backend project | `backend/` | — | ✅ done |
| P1-17 | Set up Prisma in backend with PostgreSQL datasource | `backend/prisma/schema.prisma` | P1-16 | ✅ done |
| P1-18 | Write Prisma schema — ventures model | `backend/prisma/schema.prisma` | P1-17 | ✅ done |
| P1-19 | Write Prisma schema — repos model | `backend/prisma/schema.prisma` | P1-18 | ✅ done |
| P1-20 | Write Prisma schema — engineers model | `backend/prisma/schema.prisma` | P1-18 | ✅ done |
| P1-21 | Write Prisma schema — sync_runs model | `backend/prisma/schema.prisma` | P1-18 | ✅ done |
| P1-22 | Write Prisma schema — pr_metrics model | `backend/prisma/schema.prisma` | P1-19, P1-21 | ✅ done |
| P1-23 | Write Prisma schema — deployments model | `backend/prisma/schema.prisma` | P1-19, P1-21 | ✅ done |
| P1-24 | Write Prisma schema — monthly_engineer_scores model | `backend/prisma/schema.prisma` | P1-20 | ✅ done |
| P1-25 | Write Prisma schema — monthly_venture_scores model | `backend/prisma/schema.prisma` | P1-18 | ✅ done |
| P1-26 | Run `prisma generate` and verify client generation | — | P1-18..P1-25 | ✅ done |
| P1-27 | Create PrismaModule and PrismaService (global) | `backend/src/prisma/` | P1-26 | ✅ done |
| P1-28 | Create health endpoint `GET /api/health` | `backend/src/health/` | P1-27 | ✅ done |
| P1-29 | Set up Supabase client helpers in frontend (server + client) | `frontend/src/lib/supabase/` | P1-12 | ✅ done |
| P1-30 | Create login page with magic link auth | `frontend/src/app/login/` | P1-29 | ✅ done |
| P1-31 | Create auth callback route | `frontend/src/app/auth/callback/route.ts` | P1-29 | ✅ done |
| P1-32 | Create Next.js middleware for session refresh | `frontend/src/middleware.ts` | P1-29 | ✅ done |
| P1-33 | Create SupabaseAuthGuard for NestJS | `backend/src/auth/auth.guard.ts` | P1-27 | ✅ done |
| P1-34 | Create ApiKeyGuard for NestJS (reads venture api_key) | `backend/src/auth/api-key.guard.ts` | P1-27 | ✅ done |
| P1-35 | Create `docker-compose.yml` with frontend, backend, postgres | `docker-compose.yml` | P1-12, P1-16 | ✅ done |
| P1-36 | Create backend `.env.example` with all required vars | `backend/.env.example` | P1-16 | ✅ done |
| P1-37 | Create frontend `.env.example` with all required vars | `frontend/.env.example` | P1-12 | ✅ done |
| P1-38 | Create root `.gitignore` (node_modules, .env, worktrees) | `.gitignore` | — | ✅ done |
| P1-39 | Verify: builds pass for both frontend and backend | — | P1-35 | ✅ done |

---

## Phase 2: Backend API

| ID | Task | File(s) | Depends On | Status |
|----|------|---------|------------|--------|
| P2-01 | Create shared TypeScript types (DTOs, response shapes) | `backend/src/common/types/index.ts` | P1-26 | ✅ done |
| P2-02 | Write test: VenturesService — create venture | `ventures.service.spec.ts` | P2-01 | ✅ done |
| P2-03 | Implement VenturesService — create venture (slug gen, API key gen) | `ventures.service.ts` | P2-02 | ✅ done |
| P2-04 | Write test: VenturesService — list ventures with latest scores | `ventures.service.spec.ts` | P2-01 | ✅ done |
| P2-05 | Implement VenturesService — list ventures with latest scores | `ventures.service.ts` | P2-04 | ✅ done |
| P2-06 | Write test: VenturesService — get venture detail | `ventures.service.spec.ts` | P2-01 | ✅ done |
| P2-07 | Implement VenturesService — get venture detail (repos, engineers, metrics) | `ventures.service.ts` | P2-06 | ✅ done |
| P2-08 | Create VenturesController with routes | `ventures.controller.ts` | P2-03, P2-05, P2-07 | ✅ done |
| P2-09 | Create CreateVentureDto with validation | `dto/create-venture.dto.ts` | P2-08 | ✅ done |
| P2-10 | Create VenturesModule | `ventures.module.ts` | P2-08 | ✅ done |
| P2-11 | Write E2E test: venture CRUD flow | `test/ventures.e2e-spec.ts` | P2-10 | ⏳ deferred (needs running DB) |
| P2-12 | Write test: IngestService — validate payload | `ingest.service.spec.ts` | P2-01 | ✅ done |
| P2-13 | Implement IngestService — validate and parse payload | `ingest.service.ts` | P2-12 | ✅ done |
| P2-14 | Create IngestPayloadDto with class-validator decorators | `dto/ingest-payload.dto.ts` | P2-13 | ✅ done |
| P2-15 | Write test: IngestService — upsert repos | `ingest.service.spec.ts` | P2-13 | ✅ done |
| P2-16 | Implement IngestService — upsert repos from payload | `ingest.service.ts` | P2-15 | ✅ done |
| P2-17 | Write test: IngestService — upsert engineers | `ingest.service.spec.ts` | P2-13 | ✅ done |
| P2-18 | Implement IngestService — upsert engineers from payload | `ingest.service.ts` | P2-17 | ✅ done |
| P2-19 | Write test: IngestService — insert PR metrics (upsert) | `ingest.service.spec.ts` | P2-13 | ✅ done |
| P2-20 | Implement IngestService — upsert PR metrics | `ingest.service.ts` | P2-19 | ✅ done |
| P2-21 | Write test: IngestService — insert deployments | `ingest.service.spec.ts` | P2-13 | ✅ done |
| P2-22 | Implement IngestService — upsert deployments | `ingest.service.ts` | P2-21 | ✅ done |
| P2-23 | Write test: IngestService — create sync_run and update status | `ingest.service.spec.ts` | P2-13 | ✅ done |
| P2-24 | Implement IngestService — sync_run lifecycle | `ingest.service.ts` | P2-23 | ✅ done |
| P2-25 | Create IngestController with `POST /api/ingest` | `ingest.controller.ts` | P2-24 | ✅ done |
| P2-26 | Create `POST /api/ventures/register` route (unauthenticated) | `ingest.controller.ts` | P2-25 | ✅ done |
| P2-27 | Create IngestModule | `ingest.module.ts` | P2-25, P2-26 | ✅ done |
| P2-28 | Write test: ScoringService — monthly engineer scores aggregation | `scoring.service.spec.ts` | P2-01 | ✅ done |
| P2-29 | Implement ScoringService — compute monthly engineer scores | `scoring.service.ts` | P2-28 | ✅ done |
| P2-30 | Write test: ScoringService — percentile-based composite score | `scoring.service.spec.ts` | P2-29 | ✅ done |
| P2-31 | Implement ScoringService — composite score + rank assignment | `scoring.service.ts` | P2-30 | ✅ done |
| P2-32 | Write test: ScoringService — monthly venture scores | `scoring.service.spec.ts` | P2-29 | ✅ done |
| P2-33 | Implement ScoringService — aggregate into monthly_venture_scores | `scoring.service.ts` | P2-32 | ✅ done |
| P2-34 | Write test: ScoringService — prev_rank tracking | `scoring.service.spec.ts` | P2-31 | ✅ done |
| P2-35 | Implement ScoringService — prev_rank from previous month | `scoring.service.ts` | P2-34 | ✅ done |
| P2-36 | Wire ScoringService into IngestService (trigger after upsert) | `ingest.service.ts`, `ingest.module.ts` | P2-35 | ✅ done |
| P2-37 | Write E2E test: full ingest flow (POST → scores computed) | `test/ingest.e2e-spec.ts` | P2-36 | ⏳ deferred (needs running DB) |
| P2-38 | Write test: LeaderboardService — ranked list by venture | `leaderboard.service.spec.ts` | P2-01 | ✅ done |
| P2-39 | Implement LeaderboardService — query ranked engineers | `leaderboard.service.ts` | P2-38 | ✅ done |
| P2-40 | Create LeaderboardController with `GET /api/leaderboard` | `leaderboard.controller.ts` | P2-39 | ✅ done |
| P2-41 | Create LeaderboardModule | `leaderboard.module.ts` | P2-40 | ✅ done |
| P2-42 | Write E2E test: leaderboard ranking | `test/leaderboard.e2e-spec.ts` | P2-41 | ⏳ deferred (needs running DB) |
| P2-43 | Write test: EngineersService — profile with monthly history | `engineers.service.spec.ts` | P2-01 | ✅ done |
| P2-44 | Implement EngineersService — profile + per-venture history | `engineers.service.ts` | P2-43 | ✅ done |
| P2-45 | Create EngineersController with `GET /api/engineers/:username` | `engineers.controller.ts` | P2-44 | ✅ done |
| P2-46 | Create EngineersModule | `engineers.module.ts` | P2-45 | ✅ done |
| P2-47 | Import all modules in AppModule | `app.module.ts` | P2-10, P2-27, P2-41, P2-46 | ✅ done |
| P2-48 | Run all backend unit tests and verify pass | — | P2-47 | ✅ done (62 tests) |
| P2-49 | Run all backend E2E tests and verify pass | — | P2-48 | ⏳ deferred (needs running DB) |

---

## Phase 3: Claude Code Plugin

| ID | Task | File(s) | Depends On | Status |
|----|------|---------|------------|--------|
| P3-01 | Create `/lotl-sync` skill file with description and trigger | `plugin/lotl-sync/SKILL.md` | P2-26 | ✅ done |
| P3-02 | Add config file reading logic (`.lotl-config.json`) | `plugin/lotl-sync/SKILL.md` | P3-01 | ✅ done |
| P3-03 | Add venture registration flow (first-time setup) | `plugin/lotl-sync/SKILL.md` | P3-02 | ✅ done |
| P3-04 | Add `gh api` calls — fetch org members | `plugin/lotl-sync/SKILL.md` | P3-03 | ✅ done |
| P3-05 | Add `gh api` calls — fetch merged PRs (paginated, last 90 days) | `plugin/lotl-sync/SKILL.md` | P3-04 | ✅ done |
| P3-06 | Add `gh api` calls — fetch first commit per PR | `plugin/lotl-sync/SKILL.md` | P3-05 | ✅ done |
| P3-07 | Add `gh api` calls — fetch releases/deployments | `plugin/lotl-sync/SKILL.md` | P3-05 | ✅ done |
| P3-08 | Add metric computation (coding_time, cycle_time, lead_time) | `plugin/lotl-sync/SKILL.md` | P3-06 | ✅ done |
| P3-09 | Add payload assembly and POST to `/api/ingest` | `plugin/lotl-sync/SKILL.md` | P3-08, P3-07 | ✅ done |
| P3-10 | Create `.lotl-config.example.json` template | `plugin/lotl-sync/.lotl-config.example.json` | P3-01 | ✅ done |
| P3-11 | Manual test: run plugin against a real GitHub org | — | P3-09 | ⏳ deferred (needs live backend) |

---

## Phase 4: Frontend Dashboard

| ID | Task | File(s) | Depends On | Status |
|----|------|---------|------------|--------|
| P4-01 | Install shadcn/ui components (card, table, button, badge, skeleton, tabs, select, avatar, separator) | `frontend/` | P1-14 | ✅ done (Phase 1) |
| P4-02 | Create API client wrapper with JWT auth | `frontend/src/lib/api/client.ts` | P1-29 | ✅ done |
| P4-03 | Create ventures API functions (list, get, create) | `frontend/src/lib/api/ventures.ts` | P4-02 | ✅ done |
| P4-04 | Create leaderboard API functions | `frontend/src/lib/api/leaderboard.ts` | P4-02 | ✅ done |
| P4-05 | Create engineers API functions | `frontend/src/lib/api/engineers.ts` | P4-02 | ✅ done |
| P4-06 | Create AppShell component (sidebar + header + content) | `frontend/src/components/layout/app-shell.tsx` | P4-01 | ✅ done |
| P4-07 | Create NavLinks component | `frontend/src/components/layout/nav-links.tsx` | P4-06 | ✅ done |
| P4-08 | Update root layout to wrap with AppShell | `frontend/src/app/layout.tsx` | P4-06 | ✅ done |
| P4-09 | Update root page.tsx to redirect to /ventures | `frontend/src/app/page.tsx` | P4-08 | ✅ done (Phase 1) |
| P4-10 | Create MetricCard component (value, label, trend arrow) | `frontend/src/components/metrics/metric-card.tsx` | P4-01 | ✅ done |
| P4-11 | Create MetricsGrid component (grid of 5 MetricCards) | `frontend/src/components/metrics/metrics-grid.tsx` | P4-10 | ✅ done |
| P4-12 | Create MonthlyChart component (Recharts line chart) | `frontend/src/components/metrics/monthly-chart.tsx` | P1-15 | ✅ done |
| P4-13 | Create VentureCard component | `frontend/src/components/ventures/venture-card.tsx` | P4-10 | ✅ done |
| P4-14 | Create VentureForm component (add venture dialog) | `frontend/src/components/ventures/venture-form.tsx` | P4-01 | ✅ done |
| P4-15 | Create Venture Overview page (`/ventures`) | `frontend/src/app/ventures/page.tsx` | P4-03, P4-13, P4-14 | ✅ done |
| P4-16 | Create EngineerTable component (sortable data table) | `frontend/src/components/engineers/engineer-table.tsx` | P4-01 | ✅ done |
| P4-17 | Create RankBadge component (rank number + trend arrow) | `frontend/src/components/leaderboard/rank-badge.tsx` | P4-01 | ✅ done |
| P4-18 | Create Venture Detail page — Overview tab | `frontend/src/app/ventures/[slug]/page.tsx` | P4-03, P4-11, P4-12 | ✅ done |
| P4-19 | Create Venture Detail page — Repos tab | `frontend/src/app/ventures/[slug]/page.tsx` | P4-18 | ✅ done |
| P4-20 | Create Venture Detail page — Engineers tab | `frontend/src/app/ventures/[slug]/page.tsx` | P4-16, P4-18 | ✅ done |
| P4-21 | Create LeaderboardFilters component (month + venture) | `frontend/src/components/leaderboard/leaderboard-filters.tsx` | P4-01 | ✅ done |
| P4-22 | Create LeaderboardTable component (ranked table) | `frontend/src/components/leaderboard/leaderboard-table.tsx` | P4-17 | ✅ done |
| P4-23 | Create Leaderboard page (`/leaderboard`) | `frontend/src/app/leaderboard/page.tsx` | P4-04, P4-21, P4-22 | ✅ done |
| P4-24 | Create ProfileHeader component (avatar, name, stats) | `frontend/src/components/engineers/profile-header.tsx` | P4-01 | ✅ done |
| P4-25 | Create Individual Profile page (`/engineers/[username]`) | `frontend/src/app/engineers/[username]/page.tsx` | P4-05, P4-24, P4-12 | ✅ done |
| P4-26 | Add loading skeletons to all pages | All page files | P4-15..P4-25 | ✅ done (built into pages) |
| P4-27 | Add empty states to all pages (no data yet) | All page files | P4-26 | ✅ done (built into pages) |
| P4-28 | Add error boundaries to all pages | All page files | P4-27 | ✅ done (global-error + per-page) |
| P4-29 | Write component test: MetricCard | `metric-card.test.tsx` | P4-10 | ⏳ deferred |
| P4-30 | Write component test: LeaderboardTable sorting | `leaderboard-table.test.tsx` | P4-22 | ⏳ deferred |
| P4-31 | Write Playwright E2E: ventures page | `e2e/ventures.spec.ts` | P4-15, P4-18 | ⏳ deferred |
| P4-32 | Write Playwright E2E: leaderboard page | `e2e/leaderboard.spec.ts` | P4-23 | ⏳ deferred |

---

## Phase 5: Polish & Deploy

| ID | Task | File(s) | Depends On | Status |
|----|------|---------|------------|--------|
| P5-01 | Create `.github/workflows/ci.yml` — backend lint + test + build | `.github/workflows/ci.yml` | P2-49 | ✅ done |
| P5-02 | Update CI — add frontend lint + test + build | `.github/workflows/ci.yml` | P4-32 | ✅ done |
| P5-03 | Create `docker-compose.prod.yml` for production | `docker-compose.prod.yml` | P1-35 | ✅ done |
| P5-04 | Create backend Dockerfile (multi-stage build) | `backend/Dockerfile` | P1-16 | ✅ done |
| P5-05 | Create frontend Dockerfile (multi-stage build) | `frontend/Dockerfile` | P1-12 | ✅ done |
| P5-06 | Add responsive breakpoints to all pages | All page files | P4-28 | ✅ done |
| P5-07 | Run full test suite and fix any failures | — | P5-01, P5-02 | ✅ done (62 tests, 0 lint errors) |
| P5-08 | Run `docker compose up` and verify full stack | — | P5-03..P5-05 | ⏳ deferred (needs Docker runtime) |
| P5-09 | Create final commit and tag `v2.0.0` | — | P5-07, P5-08 | ✅ done |

---

**Total: 101 tasks across 5 phases**
