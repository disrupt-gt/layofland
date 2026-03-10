# Lay of the Land Dashboard — Task Breakdown

**Derived from**: [PRD.md](./PRD.md) + [DESIGN.md](./DESIGN.md)
**Date**: 2026-02-20
**Total Tasks**: 20 (+ 5 Testing & Polish tasks)
**Phases**: 5

| Phase | Name | Focus |
|-------|------|-------|
| **1** | Foundation & Data Pipeline | Scaffolding, DB, auth, navigation, settings, upload, survey |
| **2** | Ingestion & Portfolio Overview | Ingestion pipeline, Labs Command Center |
| **3** | Venture Deep Dives & Compliance | Venture CC (Maturity, Tech, Health, Recs), Standards, Tech Matrix |
| **4** | Trends, Search & Portfolio Recs | Trends & Changes, Global Search, Labs-wide Recs Tracker, Upload History |
| **5** | Comparison, Activity & Completion | Venture Comparison, Labs-wide Activity, Remaining CC Tabs, Annotations, Export |

---

## Phase 1 — Foundation & Data Pipeline

> Get the application standing, the database ready, authentication working, navigation functional, and the full upload + survey flow operational. At the end of this phase a user can log in, register ventures/repos, upload LOTL data, validate it, and fill the survey — but data is not yet ingested into the analytics tables.

---

### Task 1: Project Scaffolding & Infrastructure Setup

**Goal**: Get the base application running in Docker with CI/CD pipeline ready.

**Scope**:
- Initialize Next.js project with TypeScript, ESLint, Prettier
- Install core dependencies: shadcn/ui, Recharts, Tailwind CSS
- Create `Dockerfile` (multi-stage build per DESIGN.md §11.2)
- Create `docker-compose.yml` with `app`, `db` (PostgreSQL 16), and `storage` (MinIO) services
- Create `docker-compose.test.yml` for isolated test environment
- Set up environment variable configuration (`.env.example`, `env.ts` validation)
- Set up GitHub Actions CI pipeline: lint, type-check, build Docker image
- Add `GET /api/health` endpoint returning status, version, DB/storage connectivity
- Configure Next.js `output: "standalone"` for production builds
- Set up Vitest + Playwright config files (empty test suites pass)

**Deliverable**: `docker compose up` starts the app on `localhost:3000` with healthy DB and storage. CI runs on PR push.

---

### Task 2: Database Schema & Migrations

**Goal**: Full database schema deployed and queryable.

**Scope**:
- Create `db/init/001-schema.sql` with all tables from DESIGN.md §3.2:
  - `ventures`, `repos`, `analysis_runs`, `repo_snapshots`, `maturity_sub_scores`
  - `venture_snapshots`, `technology_inventory`, `targets`, `venture_target_overrides`
  - `recommendations`, `recommendation_repos`, `uploads`, `survey_responses`
  - `annotations`, `audit_log`
- Create all indexes from DESIGN.md §3.2
- Create `db/init/002-targets.sql` with target seed data
- Create `db/init/003-dev-seed.sql` with 3 sample ventures, repos, and 2 runs of realistic data
- Verify schema applies cleanly on `docker compose up`
- Document the migration strategy for Supabase deployment (apply via Supabase migrations CLI)

**Deliverable**: Fresh `docker compose up -d db` creates all tables. `003-dev-seed.sql` populates realistic sample data for development.

---

### Task 3: Authentication (Supabase Auth + Magic Link)

**Goal**: Users can log in via magic link; unauthenticated users are redirected.

**Scope**:
- Integrate Supabase Auth client (`@supabase/supabase-js`)
- Create login page with email input + "Send Magic Link" button
- Configure Supabase Auth magic link provider
- Implement Next.js middleware for route protection (redirect unauthenticated users to `/login`)
- Session handling via Supabase Auth cookies (persist across tabs/refreshes)
- Store authenticated user email in session (used for `uploaded_by` in uploads)
- Create API key validation for `POST /api/ingest` (Bearer token auth, separate from magic link)
- Exclude `/api/health` and `/login` from auth protection

**Deliverable**: Users receive a magic link email, click it, and land on the dashboard. Unauthenticated access redirects to `/login`. API endpoints accept Bearer token.

---

### Task 4: App Shell & Navigation Layout

**Goal**: Sidebar navigation, global filter bar, breadcrumbs, and URL state management.

**Scope**:
- Build sidebar navigation with all 11 views (icons + labels, collapsible)
- Build global filter bar: Venture multi-select, Date Range picker (3m/6m/12m/all/custom), Run selector, Compare Mode toggle, Repo filter, Tag filter
- Implement URL state encoding/decoding for all filters (per DESIGN.md §2.2 URL schema)
- Browser back/forward navigation works with filter changes
- Breadcrumb component with progressive drill-down paths
- Create layout skeleton with sidebar + filter bar + main content area + breadcrumbs
- Responsive filter bar (collapses on smaller screens)
- Loading skeleton placeholders for the main content area

**Deliverable**: Navigating between views via sidebar works. Filters update the URL. Pasting a URL restores the exact filter state. Breadcrumbs reflect current location.

---

### Task 5: Settings — Ventures & Repos Management (View 11, Tabs 1-2)

**Goal**: Admin can register ventures and repos before uploading data.

**Scope**:
- **Ventures tab**: List all ventures (name, slug, description, tags, repo count). Add/Edit/Archive ventures. Slug auto-generated from name (URL-safe, unique). Tags via multi-select chip input. Cannot delete ventures with existing snapshots (archive only).
- **Repos tab**: List repos grouped by venture. Add/Edit repos: URL (validated as GitHub URL), display name (auto-populated from URL), venture dropdown, weight (0.1-2.0), is_primary checkbox. Link/unlink repos to ventures.
- API routes: `GET/POST/PUT /api/ventures`, `GET/POST/PUT /api/repos`
- Form validation (unique slug, valid URL, weight range)
- Toast notifications for success/error

**Deliverable**: Users can create ventures and link repos to them via the Settings page. Data persists in the database.

---

### Task 6: Data Upload & Validation + Venture Survey (View 10, Steps 1-2 & Step 4)

**Goal**: Venture leads can upload LOTL output, see validation results, and fill/update the Section B survey.

**Scope**:
- **Step 1 — Select Venture & Upload Files**: Venture selector dropdown + drag-and-drop upload zone (accepts `.zip` and `.json`, max 50 MB). "Register New Venture" inline link. Previous uploads table for selected venture.
- **Step 2 — Review & Validate**: Server-side file parsing — ZIP extraction (locate `manifest.json` + `analysis/*/data.json`) or individual JSON handling. Detected repos table with status indicators (valid/warnings/errors). Repo-venture mapping: auto-map known repos, prompt for new repos. Validation report per repo (schema compliance, warnings, errors). Run date auto-detection with manual override. Duplicate detection with replace/cancel options.
- Upload files to object storage (MinIO/S3)
- API route: `POST /api/upload/validate` — returns validation results without persisting
- **Step 4 — Venture Lead Survey (Section B)**: Prompted after successful ingestion (wired up in Phase 2) with "Next: Update Survey" as primary CTA. Changed-first layout: Quick Update (AI usage %, process %) expanded, Tooling & Release Strategy collapsed. Pre-fill from previous response with "Previously: X%" placeholders. Changed fields highlighted with blue left-border. Change summary diff before submit. Skip option (sets `survey_status = 'skipped'`).
- **View 2 — Survey Data tab (Tab 8)**: Display latest survey responses. Monthly trend lines for survey metrics (12-point). "Survey: Month Year" badge to distinguish from automated data.
- Survey response JSONB structure per DESIGN.md §4.10
- Pre-fill logic: query most recent `survey_responses` for the venture
- API routes: `GET /api/ventures/:slug/survey`, `POST /api/survey`

**Deliverable**: Users upload ZIP or JSON files, see detected repos, validation results, and repo-venture mappings. Survey form is fully functional with pre-fill, diff summary, and skip behavior. Survey data is viewable in the Venture CC Survey tab.

---

### Task 7 (Phase 1): Testing & Polish

**Goal**: Stabilize everything built in Phase 1 before moving to ingestion.

**Scope**:
- **Unit tests** (Vitest): Filter/URL state serialization round-trip, data validation (canonical schema — required fields, type checks, warning vs error), survey diff (detect changed fields between responses), slug generation
- **Component tests** (Vitest + RTL): Filter Bar (venture multi-select updates URL, date range presets, compare mode toggle), Upload Wizard Steps 1-2 (file drop zone, validation report rendering), Survey Form (pre-fill, changed-field highlighting, collapsed sections), Settings forms (venture add/edit, repo add/edit) — all tested across 4 states: loading, empty, error, partial data
- **Integration tests**: `GET/POST/PUT /api/ventures` CRUD, `GET/POST/PUT /api/repos` CRUD, `POST /api/upload/validate` (valid ZIP, valid JSON, malformed, oversized), `POST /api/survey` (new response, pre-fill from previous), auth middleware (unauthenticated redirect, valid session, API key validation)
- **E2E tests** (Playwright): Login flow (magic link), Settings CRUD (add venture → add repo), Upload flow Steps 1-2 (upload file → see validation), Survey flow (fill → submit → view in Survey tab), Filter + URL state round-trip (apply filters → copy URL → paste → verify state restored)
- Empty states with guidance for Settings, Upload, and Survey views
- Error states with retry buttons
- Loading skeletons for all Phase 1 views
- CI pipeline runs full Phase 1 test suite

**Deliverable**: Phase 1 is stable. Auth, navigation, settings, upload validation, and survey all work end-to-end with proper error handling and test coverage.

---

## Phase 2 — Ingestion & Portfolio Overview

> Wire up the ingestion pipeline that turns uploaded data into queryable analytics, then build the portfolio-level landing page. At the end of this phase leadership can upload data and immediately see portfolio health, venture scores, "What Changed" briefing, and risk analysis.

---

### Task 8: Data Ingestion Pipeline (View 10, Step 3)

**Goal**: Validated data is ingested into the database with full pipeline processing.

**Scope**:
- Implement the full ingestion pipeline from DESIGN.md §6:
  - Step 1: Parse & validate → Create `analysis_runs` row
  - Step 2: Per-repo ingestion → Insert `repo_snapshots` (full JSONB + denormalized columns), `maturity_sub_scores` (20 rows per repo), `technology_inventory` extraction
  - Step 3: Compute venture aggregates → Weighted average scores, deltas from previous run, aggregate key metrics → Insert `venture_snapshots`
  - Step 4: Recommendation lifecycle → Match new recs against existing (exact + fuzzy Levenshtein >= 80%), auto-resolve disappeared findings, respect manual overrides
- Real-time progress reporting to the UI (Steps 1-7 progress bar)
- Completion screen with score summary + CTAs ("Next: Update Survey", "View Venture Dashboard", "Skip Survey")
- Wire Step 3 completion → Step 4 (Survey) transition from Phase 1
- Partial failure handling (successful repos committed, failed repos skipped)
- API route: `POST /api/ingest` — full ingestion endpoint for both UI and CI/CLI usage
- Update `uploads` table with status tracking

**Deliverable**: Uploading LOTL output creates all necessary database records. Venture scores, sub-scores, tech inventory, and recommendations are fully populated. Progress is visible in the UI. Survey is prompted after ingestion.

---

### Task 9: Labs Command Center (View 1)

**Goal**: Portfolio-level health dashboard — the landing page after login.

**Scope**:
- Portfolio health score gauge (0-100) with trend arrow + delta
- Portfolio sparkline (6-month trend)
- Classification distribution donut chart (Traditional/AI-Assisted/AI-Enabled/AI-First)
- Venture cards grid: score gauge, classification badge, delta, sparkline, tags, risk indicator. Toggle: card view / table view.
- Venture ranking table: sortable columns (Score, Classification, Delta, Repos, Bus Factor, CI %, Open Recs, Vulnerabilities)
- "What Changed This Month" panel: ventures improved/declined with dimension-level attribution, resolved recs, new risks, technology changes. Drill-down links to relevant views.
- Top Risks cards (ventures < 50, sub-dimensions at 0-1, bus factor = 1, highest-priority recs)
- Top Improvements cards (largest positive deltas)
- Weakest Dimension bar chart (portfolio average per dimension)
- Investment Prioritization table (gap analysis, weakest dimension, estimated lift)
- All components respect global filter bar
- API routes: `GET /api/dashboard/labs` — aggregated portfolio data

**Deliverable**: Leadership opens the dashboard and sees full portfolio health, venture cards, "What Changed" briefing, risks, and investment priorities.

---

### Task 10 (Phase 2): Testing & Polish

**Goal**: Stabilize ingestion pipeline and Labs Command Center.

**Scope**:
- **Unit tests** (Vitest): Score aggregation (weighted averages), classification band assignment, delta calculation, recommendation matching (exact match, fuzzy Levenshtein >= 80%, no-match → new rec), technology extraction (all 20 categories), technology diffing (adoption, removal, replacement, version upgrade), venture aggregation (multi-repo weighted averages for scores, sub-dimensions, key metrics), target evaluation operators (`>=`, `<=`, `==`, `contains`, `not_empty`)
- **Component tests** (Vitest + RTL): Venture Card (score gauge, classification badge, delta arrow color, sparkline), Classification Donut, Portfolio Health Gauge, "What Changed" Panel, Investment Prioritization Table, Upload Wizard Step 3 (progress bar states, completion screen) — all across 4 states
- **Integration tests**: `POST /api/ingest` full matrix (valid ZIP → 201, valid JSON → 201, invalid venture slug → 404, duplicate run → 409, `?replace=true` → 201 overwrites, `?dry_run=true` → validates without persisting, malformed JSON → 422, oversized file → 413), `GET /api/runs?venture=`, ingestion pipeline end-to-end (single-repo, multi-repo aggregation, delta computation, rec lifecycle — new/continuation/auto-resolve, fuzzy match, manual override protection, tech extraction, partial failure handling), `GET /api/dashboard/labs` (portfolio aggregation, empty state, single-venture, multi-venture)
- **E2E tests** (Playwright): Full Upload → Ingest → Survey → Dashboard flow (upload ZIP → validate → ingest → fill survey → land on Labs CC → verify venture card shows new score + "What Changed" reflects data)
- Empty/error/loading/partial states for Labs CC components
- Partial data banner: "{N} of {M} ventures have data for this run"

**Deliverable**: Ingestion is battle-tested. Labs CC renders correctly with real and edge-case data. The full upload-to-dashboard flow works end-to-end.

---

## Phase 3 — Venture Deep Dives & Compliance

> Build the per-venture deep-dive views and cross-portfolio compliance analysis. At the end of this phase, engineering leads can drill into their venture's maturity, tech stack, code health, and recommendations, while architects can see standards compliance and technology standardization across the portfolio.

---

### Task 11: Venture Command Center — Maturity, Tech Stack, Code Health (View 2, Tabs 1-3)

**Goal**: Per-venture deep dive with the three most critical tabs.

**Scope**:
- **Header Summary Bar**: Venture name/description/tags, score gauge, classification badge, delta, sparkline, repo count, quick stats (bus factor, contributors, CI %, recs, vulnerabilities)
- **Tab 1 — Maturity Overview**: 5-axis radar chart (current + previous + target overlays), scorecard table (20 sub-dimensions grouped by dimension, with current/previous/delta/target/gap/status), dimension trend mini-charts. Sub-dimension drill-down: click row to expand evidence + related recs + portfolio comparison.
- **Tab 2 — Technology Stack**: Stack architecture layered diagram, technology inventory table (20 categories, detected tools, versions, target match status), AI Stack detail panel (LLM models, orchestration/agents, memory architecture, AI observability, AI stack radar), new/removed technologies diff.
- **Tab 3 — Code Health & Architecture**: Code health summary cards (LOC, files, dependencies, vulnerabilities), largest files table, architecture pattern card, scalability patterns checklist, security posture panel (5 practices, tools, target comparison), dependency health trend.
- API routes: `GET /api/ventures/:slug/overview`, `GET /api/ventures/:slug/maturity`, `GET /api/ventures/:slug/tech-stack`, `GET /api/ventures/:slug/code-health`

**Deliverable**: Engineering leads can deep-dive into their venture's maturity, tech stack, and code health with full drill-down into sub-dimensions and evidence.

---

### Task 12: Venture Command Center — Recommendations Tab (View 2, Tab 7)

**Goal**: Per-venture recommendation management with status tracking.

**Scope**:
- Recommendations list grouped by priority (High/Medium/Low)
- Each rec shows: category, finding, recommendation, impact, status badge
- Status dropdown (open/in_progress/resolved/wont_fix) with required notes for manual overrides
- Audit log entry on every status change
- Assignee field + external ticket URL field
- "Create Ticket" button (copies formatted recommendation to clipboard)
- Resolution timeline (first seen → resolved markers)
- Filter by priority, category, status
- API routes: `GET /api/ventures/:slug/recommendations`, `PATCH /api/recommendations/:id`

**Deliverable**: Venture leads can view, triage, assign, and track recommendations for their venture. Status changes are logged.

---

### Task 13: Standards Compliance & Targets (View 4 + View 11 Targets Tab)

**Goal**: Heat map gap analysis against defined targets, with editable target management.

**Scope**:
- **View 4**: Master heat map (ventures x 20 sub-dimensions), color-coded by gap severity (green/yellow/red/gray), critical targets with bold border. KPI scorecards (compliance %, standardization %, AI-First avg, observability %, hotfix rate, zero-coverage count). Compliance trend line. Worst gaps table. Target definitions panel (view-only in heat map, editable in settings).
- **View 11 — Targets tab**: List targets with metric path, operator, value, label, category, severity. Add/edit/deactivate targets. Per-venture override management (inline edit). Changes logged to `audit_log`.
- Heat map cell drill-down → venture sub-dimension evidence + recs
- Filter by dimension, status (red/yellow only), venture tags
- API routes: `GET /api/standards`, `GET/POST/PUT /api/targets`, `POST /api/targets/:id/overrides`

**Deliverable**: Leadership sees a color-coded compliance heat map. Architects can manage targets with per-venture overrides.

---

### Task 14: Technology Matrix (View 5)

**Goal**: Portfolio-wide technology comparison showing standardization and fragmentation.

**Scope**:
- Comparison table: 20 primary tech categories x N ventures + Target column. Cell content: detected tool names. Color: green (matches target), yellow (partial), red (divergent), gray (N/A).
- "Show all categories" toggle expanding to ~38 rows
- Fragmentation score (unique technologies / categories) with trend
- Standardization progress bar (% categories where all ventures align)
- Adoption tracker: per target technology, which ventures adopted, progress bar
- Technology timeline (first detected / last seen)
- Cell drill-down → versions, evidence, detection date
- Filter: divergent only, by venture tag, by technology name search
- Export as CSV
- API routes: `GET /api/tech-matrix`, `GET /api/tech-matrix/adoption`

**Deliverable**: Architects see where ventures align and diverge on technology, with fragmentation metrics and adoption tracking.

---

### Task 14B: Venture CC — Delivery Speed Tab (View 2, Tab 5) + Speed Metrics Ingestion

**Goal**: Per-venture delivery speed metrics dashboard powered by the 10 SpeedMatrix metrics.

**Scope**:
- **Schema**: Add delivery speed columns to `repo_snapshots` and `venture_snapshots` (see DESIGN.md §3.2)
- **Ingestion**: Extend ingestion pipeline (Task 8) to extract delivery speed metrics from `data_json.delivery_speed_metrics` into denormalized columns
- **Tab 5 — Delivery Speed**: Speed KPI cards (PR Lead Time, Coding Time, Cycle Time, Deploy Frequency, First Pass %), Lead Time decomposition (stacked bar: Coding + Cycle = Lead), Review quality panel (iterations avg, first-pass approval %), PR size distribution donut chart (with XL >10% target), Deployment panel (frequency, time between, failure rate), PR throughput card, Speed trends (rolling 3-month line chart), Cross-venture benchmark (this venture vs portfolio median vs best)
- **API routes**: `GET /api/ventures/:slug/speed-metrics`, `GET /api/speed-metrics?venture=<slug>&range=6m`
- All metrics reported as Median + P90 per SpeedMatrix spec
- Toggle: Median / P90 display mode

**Deliverable**: Engineering leads see their venture's delivery speed with 10 KPIs, decomposition charts, and cross-venture benchmarks. See [SpeedMatrix.md](./SpeedMatrix.md).

---

### Task 15 (Phase 3): Testing & Polish

**Goal**: Stabilize Venture CC, Standards Compliance, and Technology Matrix.

**Scope**:
- **Unit tests** (Vitest): Heat map gap computation (green/yellow/red assignment), target operator evaluation with per-venture overrides, technology target matching (exact + prefix), fragmentation score calculation, standardization percentage
- **Component tests** (Vitest + RTL): Radar Chart (5 axes, current/previous/target overlays, axis labels), Scorecard Table (20 rows grouped by dimension, color-coded gaps), Heat Map Cell (color matches severity, bold border for critical), Technology Matrix cells, AI Stack Detail Panel, Security Posture Panel, Recommendations List (grouping, status dropdown, bulk actions) — all across 4 states
- **Integration tests**: `GET /api/ventures/:slug/maturity` (scores, sub-scores, drill-down evidence), `GET /api/ventures/:slug/tech-stack` (tech inventory, AI detail), `GET /api/ventures/:slug/code-health`, `GET /api/ventures/:slug/recommendations`, `PATCH /api/recommendations/:id` (status change + audit log), `GET /api/standards` (heat map data with target evaluation), `GET/POST/PUT /api/targets` (CRUD + override), `GET /api/tech-matrix` (comparison data, fragmentation score)
- **E2E tests** (Playwright): Labs CC → click venture card → Venture CC loads → navigate tabs (Maturity, Tech, Health, Delivery Speed, Recs) → click sub-dimension → evidence expands → breadcrumbs update; Delivery Speed tab → verify KPI cards render → toggle Median/P90 → verify lead time decomposition chart → check cross-venture benchmark; Standards Compliance → heat map renders → click red cell → drill-down; Recommendation lifecycle (change status → audit logged → verify in rec list)
- Empty/error/loading/partial states for all Phase 3 views
- Sub-dimension drill-down evidence rendering
- Breadcrumb navigation across Venture CC tabs

**Deliverable**: Venture deep-dives, recommendations, compliance heat map, and tech matrix all work correctly with comprehensive test coverage and proper state handling.

---

## Phase 4 — Trends, Search & Portfolio Recommendations

> Add time-series analysis, cross-portfolio recommendation management, global search, and upload audit trail. At the end of this phase users can track metrics over time, search across all entities, manage recommendations portfolio-wide, and audit upload history.

---

### Task 16: Trends & Changes (View 6)

**Goal**: Time-series visualization of any metric for any venture or portfolio.

**Scope**:
- Primary trend chart: configurable line chart (X: months, Y: selected metric, lines: selected ventures or portfolio avg, target as dashed line, annotation markers)
- Metric picker: categorized dropdown with search — Maturity (total + 5 dimensions + 20 sub-dimensions), Process, Code Health, Activity, AI Stack
- Dimension score panel: 5 mini-line-charts with target lines
- Metric delta table: metric name, current, previous, delta, direction, target, gap
- Improvements section (green cards) + Declines section (red cards)
- Technology changes list (adoptions +, removals -, replacements →, upgrades ↑)
- Multi-venture overlay on charts
- Date range: 3m/6m/12m/all/custom
- Hover tooltips with exact values + annotations
- API routes: `GET /api/trends/:metric`, `GET /api/trends/tech-changes`

**Deliverable**: Users select any metric and see its trend over time across ventures with change attribution.

---

### Task 17: Global Search (View 9)

**Goal**: Find anything in the dashboard via full-text search.

**Scope**:
- Search modal triggered by `/` or `Cmd+K` keyboard shortcut
- Search across: venture names, repo names, technology names, recommendation text, annotation content
- Results grouped by entity type with icons
- Each result links directly to the relevant view with context pre-filtered
- Debounced search-as-you-type
- Recent searches list
- API route: `GET /api/search?q=<query>` — multi-entity search

**Deliverable**: Users press `Cmd+K`, type a query, and navigate directly to the matching venture, technology, or recommendation.

---

### Task 18: Recommendations Tracker Labs-wide (View 8) + Upload History (View 11, Tab 4)

**Goal**: Cross-portfolio recommendation management and upload audit trail.

**Scope**:
- **View 8 — Recommendations Tracker**: Summary cards (total open, high-priority, resolved this month, new this month, avg days to resolve, oldest unresolved). Recommendations table with full columns (priority, category, ventures affected, finding, rec, impact, status, assignee, ticket link, first seen, age, resolved date). Grouped view toggle (by category/venture/priority). Resolution trend chart. Filter by priority, category, venture, status, date range. Inline status change with notes. Bulk actions (select multiple → change status, assign, link ticket) with validation rules. Export CSV.
- **View 11 — Upload History tab**: Full log of all uploads (date, uploader, venture, status, repo count). Click to view validation details and survey status.
- API routes: `GET /api/recommendations` (labs-wide with filters), `GET /api/uploads`

**Deliverable**: Leadership views all recommendations across ventures with lifecycle tracking. Full upload audit trail is accessible.

---

### Task 19 (Phase 4): Testing & Polish

**Goal**: Stabilize Trends, Search, Labs-wide Recs Tracker, and Upload History.

**Scope**:
- **Unit tests** (Vitest): Technology change detection (adoption, removal, replacement, version upgrade between runs), metric delta computation for trend tables, search query tokenization and ranking
- **Component tests** (Vitest + RTL): Trend Chart (multi-series, target line, annotation markers, tooltips), Metric Picker (categorized dropdown, search filter), Search Modal (keyboard shortcut trigger, grouped results, navigation), Recommendations Table (grouping toggles, bulk action validation, status dropdown), Upload History Table — all across 4 states
- **Integration tests**: `GET /api/trends/:metric` (single venture, multi-venture overlay, portfolio average, date range filtering), `GET /api/trends/tech-changes` (technology diff between runs), `GET /api/search?q=` (multi-entity results — ventures, repos, technologies, recs, annotations; empty query; no results), `GET /api/recommendations` (labs-wide with filters — priority, category, venture, status, date range; pagination), `GET /api/uploads` (full history, filter by venture)
- **E2E tests** (Playwright): Trends view → select metric → verify chart renders → overlay second venture → change date range → verify data updates; `Cmd+K` → search technology name → click result → verify navigated to correct view; Recs Tracker → filter by priority → bulk select → change status → verify audit; Upload History → click entry → view details
- Empty states (Trends with single run: "At least 2 runs needed for trends", Search with no results, Recs Tracker with no recs)
- "At least 2 runs needed" messaging for trend views

**Deliverable**: Trends, search, portfolio recs, and upload history all work correctly with full test coverage. Edge cases handled (single run, empty results, bulk operations).

---

## Phase 5 — Comparison, Activity & Completion

> Complete all remaining views: venture comparison, labs-wide activity, remaining Venture CC tabs, annotations system, and data export. At the end of this phase the dashboard is feature-complete.

---

### Task 20: Venture Comparison (View 3)

**Goal**: Side-by-side comparison of 2-4 ventures on any dimension.

**Scope**:
- Venture picker (select 2-4 ventures)
- Overlaid radar chart (all selected ventures + target as dashed outline)
- Side-by-side scorecards (columns = ventures, rows = 20 sub-dimensions, color-coded by gap)
- Metric comparison table (any canonical schema metric selectable)
- Technology diff (aligned green / divergent orange)
- Winner/laggard indicators per dimension
- Survey metrics comparison tab (AI usage %, process metrics, tooling)
- Annotations display per venture column
- Toggle: absolute scores / deltas / gap-to-target
- Cell drill-down → venture detail
- API routes: `GET /api/compare?ventures=a,b,c`

**Deliverable**: Leadership and architects can compare any 2-4 ventures side-by-side on all dimensions, metrics, and technology.

---

### Task 21: Contributor & Activity Labs-wide (View 7) + Delivery Speed Dashboard

**Goal**: Engineering velocity, delivery speed benchmarking, and team health across the full portfolio.

**Scope**:
- Labs-wide activity summary cards (total commits, total contributors, avg CI %, avg PR cycle time)
- Commit velocity stacked bar chart (months x ventures)
- Bus factor risk table (all ventures, risk level color-coding)
- PR health comparison table (cycle time, reviews/PR, merge frequency, sortable)
- CI health comparison bar chart (per-venture success rate, 95% target line)
- Active contributors trend line chart (per venture over time)
- **Delivery Speed Dashboard (SpeedMatrix)**: Speed summary cards (6 KPIs), PR Lead Time decomposition chart (stacked bar: Coding + Cycle per venture), Review efficiency table (iterations, first-pass approval %, sortable), Deployment cadence chart (frequency + time between, per-engineer normalization), PR size distribution (stacked bar per venture, XL <10% target), PR throughput comparison, Deployment failure rate chart, Speed trends (multi-series line, metric picker). See [SpeedMatrix.md](./SpeedMatrix.md) and DESIGN.md §4.7.
- All charts respect global venture filter
- Click venture → drill to Venture CC → Delivery Speed tab
- API routes: `GET /api/activity/labs`, `GET /api/speed-metrics`, `GET /api/speed-metrics/compare`

**Deliverable**: Leadership sees portfolio-wide engineering velocity, delivery speed benchmarks across all 10 SpeedMatrix metrics, bus factor risks, PR health, and CI health.

---

### Task 22: Remaining Venture CC Tabs (View 2, Tabs 4-6) + Annotations + Export

**Goal**: Complete the remaining Venture CC tabs and add cross-cutting features.

**Scope**:
- **Tab 4 — Contributor & Activity** (per-venture): Commit velocity chart, bus factor display, top contributors table, PR health cards, CI health section, release activity cards
- **Tab 5 — Specifications & Documentation**: Spec presence list, specs-first workflow evidence, process metrics cards with target comparison
- **Tab 6 — Repo Breakdown** (multi-repo only): Repo comparison table, repo radar overlay, repo selector for individual drill-down
- **Annotations system**: Add annotations to any entity (venture, repo, run, snapshot). Annotation icon + tooltip display. Author tracking. Pinnable annotations. Display annotations in Comparison view and Labs CC.
- **Export**: CSV export for tables (recs, tech matrix, standards heat map). PNG export for charts.
- API routes: `GET/POST /api/annotations`, `GET /api/ventures/:slug/activity`, `GET /api/ventures/:slug/specs`, `GET /api/ventures/:slug/repos`

**Deliverable**: All 8 Venture CC tabs are complete. Annotations are available across all views. Key data is exportable.

---

### Task 23 (Phase 5): Testing & Polish — Final

**Goal**: Stabilize all Phase 5 features and perform full regression testing across the entire application.

**Scope**:
- **Unit tests** (Vitest): Comparison data alignment (2-4 ventures, winner/laggard computation), annotation entity resolution, CSV/PNG export formatting, bus factor risk classification, PR health metric computation
- **Component tests** (Vitest + RTL): Overlaid Radar Chart (multiple ventures + target), Side-by-Side Scorecards, Technology Diff display, Venture Picker (2-4 selection limit), Commit Velocity Stacked Bar, Bus Factor Risk Table, Annotation tooltip + pinning, Export buttons — all across 4 states
- **Integration tests**: `GET /api/compare?ventures=a,b,c` (2 ventures, 3 ventures, 4 ventures, survey metrics included), `GET /api/activity/labs` (aggregated metrics, per-venture breakdown), `GET/POST /api/annotations` (create, fetch by entity, pinning), `GET /api/ventures/:slug/activity`, `GET /api/ventures/:slug/specs`, `GET /api/ventures/:slug/repos` (multi-repo data, weighted radar)
- **E2E tests** (Playwright): Comparison flow (select 2 ventures → enable Compare Mode → verify side-by-side radar + scorecards + tech diff); Activity view → stacked bar renders → click venture → drills to Venture CC Activity tab; Annotation flow (add annotation on venture → verify icon appears → verify shown in comparison view); Export flow (export recs table as CSV → verify file download); Full regression: re-run all critical path E2E tests from Phases 1-4
- Full regression pass across all 11 views
- Performance audit: page load < 2s, view switch < 500ms, filter change < 1s
- Accessibility pass: color-blind secondary indicators on all charts, keyboard navigation

**Deliverable**: Dashboard is feature-complete. All 11 views work. Full E2E regression passes. Performance and accessibility targets met.

---

## Summary

| Phase | Tasks | Name | Outcome |
|-------|-------|------|---------|
| **1** | 1-7 | Foundation & Data Pipeline | App running, auth working, ventures/repos managed, upload + validation + survey functional |
| **2** | 8-10 | Ingestion & Portfolio Overview | Data flows from upload to analytics tables, Labs CC shows portfolio health |
| **3** | 11-15 | Venture Deep Dives & Compliance | Venture CC (Maturity, Tech, Health, **Delivery Speed**, Recs), Standards heat map, Tech Matrix |
| **4** | 16-19 | Trends, Search & Portfolio Recs | Time-series trends, global search, labs-wide recs tracker, upload history |
| **5** | 20-23 | Comparison, Activity & Completion | Venture comparison, labs-wide activity + **SpeedMatrix dashboard**, remaining tabs, annotations, export, regression |

### Dependency Chain

```
Phase 1: Foundation & Data Pipeline
  Task 1 (Scaffolding)
    └── Task 2 (Database Schema)
          └── Task 3 (Authentication)
                └── Task 4 (App Shell & Navigation)
                      ├── Task 5 (Settings: Ventures + Repos)
                      │     └── Task 6 (Upload + Validation + Survey)
                      └── Task 7 (Phase 1 Testing & Polish)
                            ── PHASE 1 COMPLETE ──

Phase 2: Ingestion & Portfolio Overview
  Task 8 (Ingestion Pipeline)  ← depends on Task 6
    └── Task 9 (Labs Command Center)
          └── Task 10 (Phase 2 Testing & Polish)
                ── PHASE 2 COMPLETE ──

Phase 3: Venture Deep Dives & Compliance
  ├── Task 11 (Venture CC: Tabs 1-3)  ← depends on Task 8
  ├── Task 12 (Venture CC: Recommendations)  ← depends on Task 8
  ├── Task 13 (Standards Compliance & Targets)  ← depends on Task 8
  ├── Task 14 (Technology Matrix)  ← depends on Task 8
  ├── Task 14B (Venture CC: Delivery Speed + Speed Ingestion)  ← depends on Task 8
  └── Task 15 (Phase 3 Testing & Polish)
        ── PHASE 3 COMPLETE ──

Phase 4: Trends, Search & Portfolio Recs
  ├── Task 16 (Trends & Changes)  ← depends on Task 8 (needs 2+ runs)
  ├── Task 17 (Global Search)  ← depends on Tasks 11-14 (searches all entities)
  ├── Task 18 (Labs-wide Recs Tracker + Upload History)  ← depends on Task 12
  └── Task 19 (Phase 4 Testing & Polish)
        ── PHASE 4 COMPLETE ──

Phase 5: Comparison, Activity & Completion
  ├── Task 20 (Venture Comparison)  ← depends on Tasks 11, 14
  ├── Task 21 (Contributor & Activity + Speed Dashboard)  ← depends on Task 8, Task 14B
  ├── Task 22 (Remaining CC Tabs + Annotations + Export)  ← depends on Task 11
  └── Task 23 (Phase 5 Testing & Polish + Full Regression)
        ── FEATURE COMPLETE ──
```
