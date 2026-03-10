# Lay of the Land Dashboard — Technical Design Document

**Version**: 4.0
**Date**: 2026-02-18
**Status**: Draft
**Author**: Engineering Leadership
**Companion**: This document implements the requirements in [PRD.md](./PRD.md)

---

## 1. Overview

This document contains the full technical design for the Lay of the Land (LOTL) Dashboard — information architecture, database schema, detailed view specifications, API contracts, ingestion pipeline, and operational requirements.

For product context (vision, personas, goals, success metrics, and feature summaries), see [PRD.md](./PRD.md).

---

## 2. Information Architecture & Navigation

### 2.1 Navigation Structure

```
┌─────────────────────────────────────────────────────────┐
│  GLOBAL FILTER BAR (persists across all views)          │
│  [Venture ▼] [Date Range ▼] [Run ▼] [Compare Mode ☐]  │
├──────────┬──────────────────────────────────────────────┤
│ Sidebar  │  Main Content Area                           │
│          │                                              │
│ 1. Labs  │  (Selected view renders here)                │
│  Command │                                              │
│  Center  │                                              │
│          │                                              │
│ 2. Ventur│                                              │
│  Command │                                              │
│  Center  │                                              │
│          │                                              │
│ 3. Compar│                                              │
│          │                                              │
│ 5. Tech  │                                              │
│  Matrix  │                                              │
│          │                                              │
│ 4. Stds  │                                              │
│  Compli. │                                              │
│          │                                              │
│ 6. Trends│                                              │
│          │                                              │
│ 7. Activ.│                                              │
│          │                                              │
│ 8. Recs  │                                              │
│  Tracker │                                              │
│          │                                              │
│ 9. Search│                                              │
│          │                                              │
│12. Leadr.│                                              │
│          │                                              │
│ ── ── ── │                                              │
│10. Upload│                                              │
│          │                                              │
│11. Settin│                                              │
├──────────┴──────────────────────────────────────────────┤
│  Breadcrumbs: Labs > Vettio > AI/ML Engineering > ...   │
└─────────────────────────────────────────────────────────┘
```

### 2.2 Global Filter Bar

The global filter bar persists at the top of every view and controls context for all components below:

| Filter | Behavior |
|--------|----------|
| **Venture** | Multi-select. Default: All. Selecting one venture switches to venture-level context. Selecting 2+ enables comparison mode. |
| **Date Range** | Preset: Last 3/6/12 months, All time, Custom range. Controls the _trend window_ for sparklines and line charts only. Scorecard values, summary cards, and delta computations always show the selected Run (latest by default). |
| **Run** | Select a specific LOTL run date. Default: Latest. Controls all point-in-time displays (scores, classifications, recommendations). When "Compare runs" is enabled, a second run picker appears to compare two points in time. |
| **Compare Mode** | Toggle. When ON, every view shows side-by-side panels for selected ventures. Comparison uses the selected Run for both ventures (same point in time). |
| **Repo** | Visible when a single venture with multiple repos is selected. Default: Aggregate (all repos combined). Select a specific repo to see repo-level data. |
| **Tag Filter** | Filter ventures by tag (e.g., "fintech", "ai-product"). Reduces the venture set across all views. |

**Filter interaction rules**:
- **Date Range** controls sparklines, trend charts, and "New Additions/Removals" timeline
- **Run** controls all current-value displays: scores, scorecards, heat maps, recommendations
- Changing a filter instantly re-queries all visible components (< 1 second target)
- Clearing all filters resets to: All ventures, Latest run, Last 6 months

**URL state encoding**: All filter states are encoded in the URL for bookmarking and sharing. Full URL schema:

```
/dashboard
  ?view=labs|venture|compare|tech|standards|trends|activity|recs|search|upload|settings|leaderboard
  &ventures=vettio,wellows           # venture slugs (multi-select)
  &run=2026-02-16                    # selected run date
  &range=6m                          # trend window: 3m|6m|12m|all|custom
  &range_start=2025-08-01            # custom range start (if range=custom)
  &range_end=2026-02-16              # custom range end
  &compare=true                      # comparison mode
  &repo=vettio-arg-backend           # specific repo (within venture)
  &tags=fintech,ai-product           # tag filter
  &tab=maturity|tech|health|activity|specs|repos|recs|survey  # venture tab
  &drill=ai_ml_engineering           # dimension drill-down
  &sub=llm_integration               # sub-dimension drill-down
  &metric=ci_success_rate            # selected metric in trends view
  &sort=score_total:desc             # table sort column:direction
  &group=category                    # recommendation grouping
  &status=open,in_progress           # recommendation status filter
```

Every navigation action updates the URL. The browser back/forward buttons work as expected. Pasting a URL restores the exact dashboard state.

### 2.3 Breadcrumbs & Drill-Down

Every view supports progressive drill-down with breadcrumbs tracking the path:

**Venture drill-down**:
```
Labs Command Center
  → Vettio (click venture card)
    → AI/ML Engineering (click dimension)
      → LLM Integration (click sub-dimension)
        → Evidence: detected LLM models, prompt management tools, etc.
```

**Labs-wide views** (Standards, Tech Matrix, Activity, Recs Tracker):
```
Labs Command Center
  → Standards Compliance (sidebar nav)
    → Vettio × AI Observability (click heat map cell)
      → Evidence (sub-dimension detail)
```

Clicking any breadcrumb level navigates back to that level. The first breadcrumb is always "Labs" (returns to Labs Command Center). For venture-scoped views, the venture name appears as the second breadcrumb.

### 2.4 Global Search

A search bar (keyboard shortcut: `/` or `Cmd+K`) searches across:
- Venture names
- Repository names
- Technology names (e.g., "Redis", "LangChain")
- Recommendation text
- Metric names (e.g., "bus factor", "hotfix rate")

Results link directly to the relevant view with context pre-filtered.

---

## 3. Data Architecture

### 3.1 Database: PostgreSQL

PostgreSQL is the recommended store. Use JSONB columns for the full canonical schema (preserving flexibility as the schema evolves) alongside denormalized columns for fields that participate in trend queries and filtering.

**Quick start**: Supabase (hosted PostgreSQL + REST API + Auth) for zero-infra overhead.

### 3.2 Schema

```sql
-- ============================================================
-- CORE ENTITIES
-- ============================================================

-- Ventures: top-level business units
CREATE TABLE ventures (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL UNIQUE,         -- e.g. "Vettio", "Wellows"
  slug          TEXT NOT NULL UNIQUE,         -- URL-safe: "vettio", "wellows"
  description   TEXT,
  tags          TEXT[] DEFAULT '{}',          -- e.g. {"fintech", "ai-product", "early-stage"}
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- Repos: individual repositories belonging to ventures
CREATE TABLE repos (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venture_id      UUID NOT NULL REFERENCES ventures(id),
  repo_url        TEXT NOT NULL UNIQUE,
  repo_name       TEXT NOT NULL,
  github_org      TEXT,                       -- extracted from URL: "disrupt-gt"
  default_branch  TEXT,
  is_primary      BOOLEAN DEFAULT true,       -- primary repo vs auxiliary
  weight          NUMERIC(3,2) DEFAULT 1.0,   -- for weighted aggregation
  created_at      TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- ANALYSIS DATA
-- ============================================================

-- Analysis Runs: one row per LOTL execution
CREATE TABLE analysis_runs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_date      DATE NOT NULL,
  tool_version  TEXT NOT NULL,
  manifest      JSONB,
  repo_count    INT,
  status        TEXT DEFAULT 'complete',      -- "complete", "partial", "failed"
  notes         TEXT,                         -- optional annotation
  created_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE(run_date)
);

-- Repo Snapshots: the core data — one row per repo per run
CREATE TABLE repo_snapshots (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id          UUID NOT NULL REFERENCES analysis_runs(id),
  repo_id         UUID NOT NULL REFERENCES repos(id),
  commit_sha      TEXT,
  analyzed_at     TIMESTAMPTZ,

  -- Denormalized maturity scores for fast queries
  -- Column names match canonical schema dimension keys
  score_total                        SMALLINT,  -- 0-100
  score_development_code_quality     SMALLINT,  -- 0-20
  score_infrastructure_operations    SMALLINT,  -- 0-20
  score_ai_ml_engineering            SMALLINT,  -- 0-20
  score_specs_documentation          SMALLINT,  -- 0-20
  score_architecture_design          SMALLINT,  -- 0-20
  classification                     TEXT,      -- Traditional/AI-Assisted/AI-Enabled/AI-First

  -- Denormalized key metrics for trend queries and cards
  bus_factor                SMALLINT,
  active_contributors_90d   SMALLINT,
  total_commits             INT,
  ci_success_rate           NUMERIC(5,2),
  hotfix_rate_pct           NUMERIC(5,2),
  rollback_rate_pct         NUMERIC(5,2),
  pr_cycle_time_hours       NUMERIC(8,2),
  pr_merge_frequency_week   NUMERIC(8,2),
  avg_reviews_per_pr        NUMERIC(5,2),
  dependency_count_total    INT,
  open_vulnerability_alerts INT,
  source_file_count         INT,
  lines_of_code_total       INT,
  open_issues               INT,
  total_releases            INT,
  releases_last_90d         INT,

  -- Delivery Speed Metrics (SpeedMatrix — see SpeedMatrix.md)
  pr_lead_time_median_hrs   NUMERIC(8,2),   -- First Commit → Merge (median)
  pr_lead_time_p90_hrs      NUMERIC(8,2),   -- First Commit → Merge (P90)
  pr_cycle_time_median_hrs  NUMERIC(8,2),   -- PR Created → Merge (median)
  pr_cycle_time_p90_hrs     NUMERIC(8,2),   -- PR Created → Merge (P90)
  coding_time_median_hrs    NUMERIC(8,2),   -- First Commit → PR Created (median)
  coding_time_p90_hrs       NUMERIC(8,2),   -- First Commit → PR Created (P90)
  review_iterations_avg     NUMERIC(5,2),   -- Avg review cycles per PR
  first_pass_approval_pct   NUMERIC(5,2),   -- % PRs approved on first review
  deployment_frequency       INT,            -- Successful prod deployments/month
  time_between_deploys_hrs  NUMERIC(8,2),   -- Avg hours between deployments
  pr_throughput              INT,            -- PRs merged/month
  pr_size_pct_small         NUMERIC(5,2),   -- % PRs < 100 lines
  pr_size_pct_medium        NUMERIC(5,2),   -- % PRs 100-400 lines
  pr_size_pct_large         NUMERIC(5,2),   -- % PRs 400-1000 lines
  pr_size_pct_xl            NUMERIC(5,2),   -- % PRs > 1000 lines
  deployment_failure_pct    NUMERIC(5,2),   -- % deployments failed/rollback/hotfix

  -- Full canonical JSON — the complete data.json
  data_json     JSONB NOT NULL,

  created_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE(run_id, repo_id)
);

-- Sub-dimension scores: 20 rows per snapshot for granular tracking
CREATE TABLE maturity_sub_scores (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_id     UUID NOT NULL REFERENCES repo_snapshots(id),
  dimension       TEXT NOT NULL,               -- e.g. "development_code_quality"
  sub_dimension   TEXT NOT NULL,               -- e.g. "testing"
  score           SMALLINT NOT NULL,           -- 0-5
  UNIQUE(snapshot_id, dimension, sub_dimension)
);

-- ============================================================
-- VENTURE-LEVEL AGGREGATES (materialized per run)
-- ============================================================

-- Pre-computed venture-level aggregated scores
CREATE TABLE venture_snapshots (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id          UUID NOT NULL REFERENCES analysis_runs(id),
  venture_id      UUID NOT NULL REFERENCES ventures(id),

  -- Aggregated scores (weighted average across repos)
  -- Column names match canonical schema dimension keys
  score_total                        NUMERIC(5,2),
  score_development_code_quality     NUMERIC(5,2),
  score_infrastructure_operations    NUMERIC(5,2),
  score_ai_ml_engineering            NUMERIC(5,2),
  score_specs_documentation          NUMERIC(5,2),
  score_architecture_design          NUMERIC(5,2),
  classification            TEXT,
  repo_count                SMALLINT,

  -- Aggregated key metrics
  bus_factor_min            SMALLINT,         -- worst bus factor across repos
  active_contributors_total SMALLINT,
  ci_success_rate_avg       NUMERIC(5,2),
  hotfix_rate_avg           NUMERIC(5,2),
  rollback_rate_avg         NUMERIC(5,2),
  total_commits_sum         INT,
  lines_of_code_total       INT,
  open_vulnerability_alerts INT,
  recommendation_count_open INT,
  recommendation_count_high INT,

  -- Delivery Speed Metrics aggregated (SpeedMatrix — see SpeedMatrix.md)
  pr_lead_time_median_hrs   NUMERIC(8,2),
  pr_lead_time_p90_hrs      NUMERIC(8,2),
  pr_cycle_time_median_hrs  NUMERIC(8,2),
  coding_time_median_hrs    NUMERIC(8,2),
  review_iterations_avg     NUMERIC(5,2),
  first_pass_approval_pct   NUMERIC(5,2),
  deployment_frequency       INT,
  time_between_deploys_hrs  NUMERIC(8,2),
  pr_throughput              INT,
  pr_size_pct_xl            NUMERIC(5,2),
  deployment_failure_pct    NUMERIC(5,2),

  -- Sub-dimension aggregated scores (pre-computed weighted averages)
  -- Stored as JSONB for flexibility: {"testing": 3.5, "cicd": 4.0, ...}
  sub_dimension_scores      JSONB,

  -- Deltas from previous run (pre-computed)
  delta_score_total                    NUMERIC(5,2),     -- positive = improved
  delta_score_development_code_quality NUMERIC(5,2),
  delta_score_infrastructure_operations NUMERIC(5,2),
  delta_score_ai_ml_engineering        NUMERIC(5,2),
  delta_score_specs_documentation      NUMERIC(5,2),
  delta_score_architecture_design      NUMERIC(5,2),

  -- Previous run scores (for quick comparison without joining)
  prev_score_total          NUMERIC(5,2),
  prev_classification       TEXT,

  created_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE(run_id, venture_id)
);

-- ============================================================
-- TECHNOLOGY INVENTORY (extracted from JSONB for fast queries)
-- ============================================================

CREATE TABLE technology_inventory (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_id     UUID NOT NULL REFERENCES repo_snapshots(id),
  category        TEXT NOT NULL,               -- e.g. "languages", "backend_frameworks"
  subcategory     TEXT,                        -- e.g. "primary_databases", "cache_layers"
  technology_name TEXT NOT NULL,               -- e.g. "PostgreSQL", "Redis 5.0.1"
  matches_target  BOOLEAN,                    -- true if aligns with target standard
  UNIQUE(snapshot_id, category, subcategory, technology_name)
);

-- Technology extraction algorithm (executed during ingestion):
-- For each repo_snapshot:
--   1. Iterate all array fields in data_json.developer_tools.*.{category}
--   2. For each entry (string value), insert one row:
--        (snapshot_id, category=parent_key, subcategory=field_name,
--         technology_name=value, matches_target=<compare against targets table>)
--   3. Same for data_json.ai_capabilities.*.{category}
--   4. Version parsing: if value contains version pattern (e.g., "pytest 8.4.0"),
--      store full string as technology_name. UI splits name/version for display.
--   5. Target matching: exact string match first, then prefix match
--      (e.g., target "PostgreSQL" matches "PostgreSQL 16.2")

-- ============================================================
-- TARGETS & COMPLIANCE
-- ============================================================

CREATE TABLE targets (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  metric_path     TEXT NOT NULL UNIQUE,
  operator        TEXT NOT NULL,               -- ">=", "<=", "==", "contains", "not_empty"
  target_value    TEXT NOT NULL,
  label           TEXT NOT NULL,
  category        TEXT,                        -- "maturity", "technology", "process"
  severity        TEXT DEFAULT 'warning',      -- "critical", "warning", "info"
  active          BOOLEAN DEFAULT true,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

-- Per-venture target overrides (some ventures may have different targets)
CREATE TABLE venture_target_overrides (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venture_id      UUID NOT NULL REFERENCES ventures(id),
  target_id       UUID NOT NULL REFERENCES targets(id),
  override_value  TEXT NOT NULL,               -- overridden target value
  reason          TEXT,
  UNIQUE(venture_id, target_id)
);

-- ============================================================
-- RECOMMENDATIONS TRACKING
-- ============================================================

CREATE TABLE recommendations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venture_id      UUID NOT NULL REFERENCES ventures(id),  -- denormalized for fast venture-level queries
  first_seen_run  UUID NOT NULL REFERENCES analysis_runs(id),
  resolved_run    UUID REFERENCES analysis_runs(id),
  priority        TEXT NOT NULL,               -- "high", "medium", "low"
  category        TEXT NOT NULL,               -- "Testing", "Security", "AI Observability"
  finding         TEXT NOT NULL,
  recommendation  TEXT NOT NULL,
  impact          TEXT,
  status          TEXT NOT NULL DEFAULT 'open', -- "open", "in_progress", "resolved", "wont_fix"
  status_changed_by TEXT,                      -- "auto" or user identifier
  assignee        TEXT,                        -- assigned person/team
  external_ticket_url TEXT,                    -- link to Jira/Linear/GitHub Issue
  notes           TEXT,                        -- manual annotation
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE recommendation_repos (
  recommendation_id UUID NOT NULL REFERENCES recommendations(id),
  repo_id           UUID NOT NULL REFERENCES repos(id),
  PRIMARY KEY(recommendation_id, repo_id)
);

-- ============================================================
-- UPLOADS & SURVEY DATA
-- ============================================================

-- Uploads: tracks every data submission for accountability
CREATE TABLE uploads (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venture_id      UUID NOT NULL REFERENCES ventures(id),
  run_id          UUID REFERENCES analysis_runs(id),  -- linked after successful ingestion
  uploaded_by     TEXT,                                -- uploader name/email
  upload_type     TEXT NOT NULL,                       -- "zip", "individual_json"
  file_count      INT,
  repo_count      INT,
  status          TEXT NOT NULL DEFAULT 'pending',     -- "pending", "processing", "complete", "partial", "failed"
  survey_status   TEXT DEFAULT 'pending',              -- "pending", "completed", "skipped"
  errors          JSONB,                               -- error details if any
  created_at      TIMESTAMPTZ DEFAULT now()
);

-- Survey responses: Section B data filled by venture leads during upload
CREATE TABLE survey_responses (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venture_id           UUID NOT NULL REFERENCES ventures(id),
  upload_id            UUID REFERENCES uploads(id),          -- links survey to the upload session
  survey_date          DATE NOT NULL,                        -- matches the LOTL plugin run date
  respondent_name      TEXT,                                 -- venture lead who filled it
  respondent_role      TEXT,                                 -- e.g. "Lead", "Senior"
  responses            JSONB NOT NULL,                       -- full survey payload (see §4.10 for structure)
  changed_fields       TEXT[] DEFAULT '{}',                  -- which fields changed from previous response
  previous_response_id UUID REFERENCES survey_responses(id), -- links to the response this was based on
  created_at           TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- ANNOTATIONS & AUDIT
-- ============================================================

CREATE TABLE annotations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type     TEXT NOT NULL,               -- "venture", "repo", "run", "snapshot"
  entity_id       UUID NOT NULL,
  author          TEXT,
  content         TEXT NOT NULL,               -- e.g. "Score dropped due to major refactoring"
  pinned          BOOLEAN DEFAULT false,
  created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE audit_log (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action          TEXT NOT NULL,               -- "recommendation_status_change", "target_updated"
  entity_type     TEXT NOT NULL,
  entity_id       UUID NOT NULL,
  old_value       JSONB,
  new_value       JSONB,
  actor           TEXT,
  created_at      TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- INDIVIDUAL LEADERBOARD (View 12 — see docs/plans/2026-03-05-individual-leaderboard-design.md)
-- ============================================================

-- Engineers: auto-detected from GitHub + admin-curated
CREATE TABLE engineers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  github_username TEXT NOT NULL UNIQUE,
  display_name    TEXT,
  email           TEXT,
  primary_venture_id UUID REFERENCES ventures(id),
  is_excluded     BOOLEAN DEFAULT false,
  excluded_reason TEXT,
  tags            TEXT[] DEFAULT '{}',
  first_seen_run  UUID REFERENCES analysis_runs(id),
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

-- Monthly scores: one row per engineer per scoring month
CREATE TABLE engineer_scores (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  engineer_id     UUID NOT NULL REFERENCES engineers(id),
  run_id          UUID NOT NULL REFERENCES analysis_runs(id),
  scoring_month   DATE NOT NULL,

  -- Dimension scores (0-100)
  score_speed         SMALLINT NOT NULL,
  score_quality       SMALLINT NOT NULL,
  score_collaboration SMALLINT NOT NULL,
  score_composite     SMALLINT NOT NULL,

  -- Speed metrics (raw values)
  pr_lead_time_median_hrs   NUMERIC(8,2),
  coding_time_median_hrs    NUMERIC(8,2),
  pr_throughput             INT,
  deployment_frequency      INT,

  -- Quality metrics (raw values)
  first_pass_approval_pct   NUMERIC(5,2),
  review_iterations_avg     NUMERIC(5,2),
  pr_size_pct_small         NUMERIC(5,2),
  deployment_failure_pct    NUMERIC(5,2),

  -- Collaboration metrics (raw values)
  pr_reviews_given          INT,
  review_cycle_time_hrs     NUMERIC(8,2),
  cross_repo_prs            INT,
  time_between_deploys_hrs  NUMERIC(8,2),

  -- AI tracking
  ai_commit_pct             NUMERIC(5,2),

  -- Delta from previous month
  delta_composite           SMALLINT,

  -- Rankings
  rank_composite            SMALLINT,
  rank_speed                SMALLINT,
  rank_quality              SMALLINT,
  rank_collaboration        SMALLINT,

  created_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE(engineer_id, scoring_month)
);

-- Badges earned by engineers
CREATE TABLE engineer_badges (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  engineer_id     UUID NOT NULL REFERENCES engineers(id),
  badge_key       TEXT NOT NULL,
  scoring_month   DATE NOT NULL,
  earned_at       TIMESTAMPTZ DEFAULT now(),
  UNIQUE(engineer_id, badge_key, scoring_month)
);

-- Badge definitions (seed data)
CREATE TABLE badge_definitions (
  key             TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  description     TEXT NOT NULL,
  category        TEXT NOT NULL,        -- "dimension", "metric", "ai", "streak"
  condition_desc  TEXT NOT NULL,
  icon            TEXT
);

-- ============================================================
-- INDEXES
-- ============================================================

-- Core query performance indexes
CREATE INDEX idx_repo_snapshots_run       ON repo_snapshots(run_id);
CREATE INDEX idx_repo_snapshots_repo      ON repo_snapshots(repo_id);
CREATE INDEX idx_repo_snapshots_run_repo  ON repo_snapshots(run_id, repo_id);
CREATE INDEX idx_venture_snapshots_run    ON venture_snapshots(run_id, venture_id);
CREATE INDEX idx_venture_snapshots_venture ON venture_snapshots(venture_id);
CREATE INDEX idx_analysis_runs_date       ON analysis_runs(run_date DESC);
CREATE INDEX idx_maturity_sub_scores_snap ON maturity_sub_scores(snapshot_id);
CREATE INDEX idx_tech_inventory_snap      ON technology_inventory(snapshot_id);
CREATE INDEX idx_tech_inventory_name      ON technology_inventory(technology_name);  -- for ILIKE search
CREATE INDEX idx_recommendations_status   ON recommendations(status, priority);
CREATE INDEX idx_recommendations_venture ON recommendations(venture_id, status);
CREATE INDEX idx_recommendation_repos_rec ON recommendation_repos(recommendation_id);
CREATE INDEX idx_recommendation_repos_repo ON recommendation_repos(repo_id);
CREATE INDEX idx_repos_venture            ON repos(venture_id);
CREATE INDEX idx_uploads_venture          ON uploads(venture_id);
CREATE INDEX idx_survey_responses_venture ON survey_responses(venture_id, survey_date DESC);
CREATE INDEX idx_annotations_entity       ON annotations(entity_type, entity_id);

-- Leaderboard indexes
CREATE INDEX idx_engineer_scores_month      ON engineer_scores(scoring_month);
CREATE INDEX idx_engineer_scores_composite  ON engineer_scores(scoring_month, score_composite DESC);
CREATE INDEX idx_engineer_scores_engineer   ON engineer_scores(engineer_id, scoring_month);
CREATE INDEX idx_engineer_badges_month      ON engineer_badges(scoring_month);
CREATE INDEX idx_engineer_badges_engineer   ON engineer_badges(engineer_id);
CREATE INDEX idx_engineers_excluded         ON engineers(is_excluded) WHERE NOT is_excluded;

-- JSONB indexes for technology searches within data_json
CREATE INDEX idx_repo_snapshots_data_gin  ON repo_snapshots USING gin(data_json);
```

### 3.3 Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| **Full `data_json` JSONB column** | Any field from the canonical schema can be queried without schema migrations. Future schema additions work automatically. |
| **Denormalized score/metric columns** | Fast sorting, filtering, and trend queries without JSONB extraction. |
| **`venture_snapshots` aggregate table** | Pre-computed per-venture scores avoid expensive aggregation queries. Populated during ingestion. |
| **`technology_inventory` extracted table** | Enables fast queries like "which ventures use Redis?" without JSONB path queries on every snapshot. |
| **`venture_target_overrides`** | Different ventures may have different maturity targets (e.g., early-stage venture targets 60, mature targets 80). |
| **Recommendation status: 4 states** | `open` → `in_progress` → `resolved` / `wont_fix`. Manual override with audit trail. |
| **`annotations` table** | Leadership can annotate any data point with context (e.g., "Score dropped because we split repos"). |
| **`audit_log`** | Track all manual changes for accountability. |
| **`repos.weight` column** | Multi-repo ventures can weight repos by importance (e.g., backend = 1.0, docs-site = 0.3). |
| **`ventures.tags`** | Enable filtering/grouping by tag (e.g., "show all fintech ventures"). |

### 3.4 Multi-Repo Venture Aggregation

When a venture has multiple repos, the **venture-level score** is computed as:

```
venture_score = SUM(repo_score × repo_weight) / SUM(repo_weight)
```

- `repo.weight` defaults to 1.0 (equal weight)
- Can be overridden per repo (e.g., main backend = 1.0, admin dashboard = 0.5, docs site = 0.2)
- Classification is determined by the aggregated score using standard classification bands

**Sub-dimension aggregation** follows the same weighted logic:

```
venture_sub_score("testing") = SUM(repo_sub_score("testing") × repo_weight) / SUM(repo_weight)
```

These are stored as JSONB in `venture_snapshots.sub_dimension_scores`:
```json
{
  "testing": 3.5, "cicd": 4.0, "code_quality_tools": 3.0, "observability": 2.5,
  "cloud_maturity": 3.0, "containerization": 4.0, "security": 2.0, "environments": 3.5,
  "llm_integration": 4.0, "agent_architecture": 3.5, "memory_rag": 2.0, "ai_observability": 1.0,
  "spec_presence": 4.0, "specs_first_workflow": 3.0, "documentation_coverage": 3.5, "process_metrics": 2.5,
  "architecture_clarity": 3.0, "api_design": 2.5, "integration_patterns": 2.0, "scalability": 1.5
}
```

**Display rule**: The Venture Command Center Scorecard always shows the **latest run** scores. The "Previous" column shows the same run's predecessor. Trends are available in the Trends view, not in the Scorecard.

The `venture_snapshots` table stores all pre-computed aggregates, recomputed on each ingestion.

### 3.5 Key Query Patterns

**Month-on-month venture trend**:
```sql
SELECT ar.run_date, vs.score_total, vs.delta_score_total, vs.classification
FROM venture_snapshots vs
JOIN analysis_runs ar ON vs.run_id = ar.id
WHERE vs.venture_id = :venture_id
ORDER BY ar.run_date;
```

**Labs-level portfolio health over time**:
```sql
SELECT ar.run_date,
       AVG(vs.score_total) AS portfolio_avg,
       MIN(vs.score_total) AS portfolio_min,
       MAX(vs.score_total) AS portfolio_max,
       COUNT(*) AS venture_count
FROM venture_snapshots vs
JOIN analysis_runs ar ON vs.run_id = ar.id
GROUP BY ar.run_date
ORDER BY ar.run_date;
```

**Technology search ("who uses Redis?")**:
```sql
SELECT v.name AS venture, r.repo_name, ti.category, ti.technology_name
FROM technology_inventory ti
JOIN repo_snapshots rs ON ti.snapshot_id = rs.id
JOIN repos r ON rs.repo_id = r.id
JOIN ventures v ON r.venture_id = v.id
JOIN analysis_runs ar ON rs.run_id = ar.id
WHERE ti.technology_name ILIKE '%redis%'
  AND ar.run_date = (SELECT MAX(run_date) FROM analysis_runs);
```

**Ventures with critical gaps (sub-dimensions scoring 0-1)**:
```sql
SELECT v.name AS venture, ms.dimension, ms.sub_dimension, ms.score
FROM maturity_sub_scores ms
JOIN repo_snapshots rs ON ms.snapshot_id = rs.id
JOIN repos r ON rs.repo_id = r.id
JOIN ventures v ON r.venture_id = v.id
JOIN analysis_runs ar ON rs.run_id = ar.id
WHERE ms.score <= 1
  AND ar.run_date = (SELECT MAX(run_date) FROM analysis_runs)
ORDER BY ms.score, v.name;
```

**"What changed this month" — all deltas**:
```sql
SELECT v.name, vs.score_total, vs.delta_score_total,
       vs.delta_score_development_code_quality,
       vs.delta_score_infrastructure_operations,
       vs.delta_score_ai_ml_engineering,
       vs.delta_score_specs_documentation,
       vs.delta_score_architecture_design,
       vs.recommendation_count_open, vs.recommendation_count_high
FROM venture_snapshots vs
JOIN ventures v ON vs.venture_id = v.id
WHERE vs.run_id = (SELECT id FROM analysis_runs ORDER BY run_date DESC LIMIT 1)
ORDER BY vs.delta_score_total;
```

---

## 4. Dashboard Views

### View 1: Labs Command Center (Landing Page)

**Purpose**: Portfolio-level health at a glance. The first thing leadership sees. Answers: "How is the portfolio doing? What needs attention?"

**Layout**: Full-width header metrics → venture grid → risk/insight panels

**Components**:

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Portfolio Health Score** | Large number (0-100) — weighted average of all venture scores. Trend arrow (up/down/flat) and delta from previous month. Subtext: "X ventures, Y repos analyzed" | `AVG(venture_snapshots.score_total)` for latest run, delta from previous |
| **Portfolio Sparkline** | 6-month trend line next to the health score | `venture_snapshots` grouped by `run_date` |
| **Classification Distribution** | Donut chart: count of ventures in each band (Traditional / AI-Assisted / AI-Enabled / AI-First) with target overlay | `venture_snapshots.classification` for latest run |
| **Venture Cards Grid** | One card per venture, each showing: (1) Name + description, (2) Score gauge 0-100, (3) Classification badge, (4) Delta from last month (green/red), (5) 6-month sparkline, (6) Tags, (7) Top risk indicator (if any high-priority open recs) | `venture_snapshots` + `ventures.tags` + `recommendations` |
| **Venture Ranking Table** | Sortable table: Venture, Score, Classification, Delta, Repos, Bus Factor (min), CI Success %, Open Recs (High), Open Vulnerabilities | `venture_snapshots` denormalized columns |
| **What Changed This Month** | Auto-generated briefing panel with attribution. For each venture: "Vettio improved +4 (Infra +3, Dev +2, AI -1)" showing **dimension-level deltas** (0-20 scale, stored in `venture_snapshots.delta_score_*` columns). Only dimensions with non-zero deltas are shown. Sections: (1) Ventures improved (green, with dimension attribution), (2) Ventures declined (red, with dimension attribution), (3) Recommendations resolved (count + list, auto vs manual badge), (4) New risks detected, (5) Technologies adopted/dropped/upgraded (specific tool names with change type). **Drill-down targets**: clicking a venture name → Venture Command Center (View 2, Maturity tab); clicking a dimension name → Venture CC with `&drill={dimension}` URL param; clicking a resolved recommendation → Recommendations Tracker (View 8) filtered to that rec; clicking a technology change → Venture CC Tech Stack tab; clicking "New risks" item → Standards Compliance (View 4) filtered to that venture. | `venture_snapshots` delta columns + `recommendations` status changes + `technology_inventory` diff |
| **Top Risks** | Cards showing: (1) Ventures scoring < 50, (2) Sub-dimensions at 0-1 across portfolio, (3) Bus factor = 1 warnings, (4) Highest-priority unresolved recs | Multi-query aggregation |
| **Top Improvements** | Cards showing metrics with the largest positive delta from previous month across portfolio | Positive deltas from `venture_snapshots` |
| **Weakest Dimension (Portfolio)** | Bar chart: average score per dimension across all ventures. Highlights the weakest one with call-to-action | `AVG(venture_snapshots.score_*)` grouped by dimension |
| **Investment Prioritization Table** | Sortable table answering "Where should we invest next?". Columns: Venture, Current Score, Target (80), Gap, Weakest Dimension, Sub-dimensions at 0-1 (count), High-Priority Recs (count), Estimated Lift (if weakest dimension improved by +5, what's the new total?). Sorted by gap descending (biggest gap = most investment needed). Color-coded by urgency | `venture_snapshots` + `maturity_sub_scores` + `recommendations` aggregated |
| **Dimension Leverage Analysis** | For each dimension: if ALL ventures improved this dimension by +1 sub-dimension point, how much would portfolio average improve? Answers: "Which dimension gives the highest ROI across the portfolio?" | Computed from `venture_snapshots` and `maturity_sub_scores` |

**Interactions**:
- Click venture card → navigates to View 2 (Venture Command Center) for that venture
- Click risk card → navigates to relevant detail view with context
- Click "What Changed" items → drills into the specific venture or recommendation
- Global filter bar controls all data
- Toggle: Card view / Table view for venture listing

---

### View 2: Venture Command Center (Per-Venture Deep Dive)

**Purpose**: Comprehensive deep dive into a single venture. Everything about this venture on one page, organized in collapsible sections with drill-down into each dimension.

**Layout**: Header summary → tabbed sections → recommendation sidebar

**Header Summary Bar**:

| Element | Description |
|---------|-------------|
| Venture name, description, tags | From `ventures` table |
| Overall score gauge (0-100) | From `venture_snapshots.score_total` |
| Classification badge | From `venture_snapshots.classification` |
| Delta from last month | From `venture_snapshots.delta_score_total` |
| 6-month sparkline | Historical `venture_snapshots` |
| Repo count | From `venture_snapshots.repo_count` |
| Quick stats row: Bus Factor, Active Contributors, CI %, Open Recs, Vulnerabilities | From `venture_snapshots` |

**Tabbed Sections**:

#### Tab 1: Maturity Overview

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Radar Chart** | 5-axis radar (Dev, Infra, AI, Specs, Arch). Three overlaid shapes: solid = current month, dotted = previous month, dashed = target. Axes labeled with score (e.g., "Dev 14/20") | `venture_snapshots` dimension scores + previous run + `targets` |
| **Scorecard Table** | 20 rows (one per sub-dimension), grouped by dimension. Columns: Sub-dimension, Current (0-5), Previous, Delta, Target, Gap, Status icon (green/yellow/red) | `maturity_sub_scores` for latest and previous run |
| **Dimension Trend Mini-Charts** | 5 small line charts (one per dimension, 0-20) showing 6-month trend with target line | Historical `repo_snapshots.score_*` |

**Drill-down**: Click any sub-dimension row → expands inline to show:
- Evidence from `data_json` (e.g., for "Testing": detected test frameworks, coverage tools, test file count)
- Specific recommendations related to this sub-dimension
- Comparison with portfolio average for this sub-dimension

#### Tab 2: Technology Stack

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Stack Architecture Diagram** | Visual layered diagram: Frontend → Backend → Data → Infrastructure → AI. Each layer lists detected technologies | `data_json->'developer_tools'` + `data_json->'ai_capabilities'` |
| **Technology Inventory Table** | Grouped by category (17 developer_tools + 3 AI = 20 categories). Each row: Category, Detected Tool(s), Version, Target, Match Status (green check / red X) | `technology_inventory` + `targets` WHERE category='technology' |
| **AI Stack Detail Panel** | Dedicated expandable section for AI capabilities. Sub-sections: (1) **LLM Models**: table listing each model (provider, model name, use in this repo — extracted from data_json), count badge "X models in use", target comparison. (2) **Orchestration & Agents**: framework, agent architecture type, state machines, MCP tools. (3) **Memory Architecture**: 5-row table (short-term, long-term, session-based, project-based, knowledge graphs) with description of each. (4) **AI Observability**: tracing tools, evaluation frameworks, prompt testing, cost tracking — each with presence indicator (green/red). (5) **AI Stack Score**: radar mini-chart for the 4 AI sub-dimensions (LLM Integration, Agent Architecture, Memory/RAG, AI Observability) with target overlay | `data_json->'ai_capabilities'` (all 3 sub-sections) + `maturity_sub_scores` WHERE dimension='ai_ml_engineering' |
| **New/Removed Technologies** | List of technologies added or dropped since last run | Diff of `technology_inventory` between runs |

#### Tab 3: Code Health & Architecture

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Code Health Summary** | Cards: Total LOC (by language breakdown), Source files, Dependencies (prod/dev/total), Open vulnerabilities | `data_json->'code_health'` |
| **Largest Files** | Table: file path, line count, language — for the top 10 largest files | `data_json->'code_health'->'largest_files'` |
| **Architecture Pattern** | Card showing: style, layers, service boundaries | `data_json->'architecture'->'architecture_pattern'` |
| **Scalability Patterns** | Checklist: caching (yes/no + tool), connection pooling, CDN, rate limiting, distributed locking | `data_json->'architecture'->'scalability_patterns'` |
| **Security Posture** | Dedicated security panel with 5 rows: dependency scanning, secrets management, security CI checks, security headers, input validation. Each row shows: (1) Status icon (green=present, red=missing), (2) Detected tool name or "Not detected", (3) Target tool (from targets table), (4) Match status. Summary card at top: "X/5 security practices in place". Vulnerability count card: open alerts with severity breakdown if available from `code_health.open_vulnerability_alerts`. Cross-venture comparison link: "See how other ventures score on security" | `data_json->'developer_tools'->'security_posture'` + `repo_snapshots.open_vulnerability_alerts` + `targets` |
| **Dependency Health** | Dependency count trend over time, vulnerability alert count | Historical `repo_snapshots.dependency_count_total` and `open_vulnerability_alerts` |

#### Tab 4: Contributor & Activity

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Commit Velocity Chart** | Bar chart: monthly commits. If multi-repo, stacked by repo | `data_json->'contributor_metrics'->'commit_velocity_per_month'` |
| **Bus Factor** | Large number with risk indicator (red if 1, yellow if 2, green if 3+) | `repo_snapshots.bus_factor` |
| **Top Contributors** | Table: name, commits, % of total | `data_json->'contributor_metrics'->'top_contributors'` |
| **PR Health** | Cards: cycle time (median hours), avg reviews per PR, merge frequency per week. Each with trend arrow | `repo_snapshots` PR metrics |
| **CI Health** | Workflows list, runs last 30d (total/success/fail), success rate gauge | `data_json->'ci_health'` |
| **Release Activity** | Cards: total releases, releases last 90d, latest release tag, versioning scheme, changelogs present | `data_json->'release_metrics'` |

#### Tab 5: Delivery Speed (SpeedMatrix)

> Per-venture delivery speed metrics. See [SpeedMatrix.md](./SpeedMatrix.md) for definitions and formulas.

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Speed KPI Cards** | 5 primary KPIs: PR Lead Time (median), Coding Time (median), PR Cycle Time (median), Deployment Frequency, First Pass Approval % | `repo_snapshots` speed columns |
| **Lead Time Decomposition** | Stacked bar: Coding Time + PR Cycle Time = PR Lead Time. Median & P90 toggle. Month-over-month trend. Highlights whether bottleneck is in development or review | `repo_snapshots.pr_lead_time_median_hrs`, `coding_time_median_hrs`, `pr_cycle_time_median_hrs` |
| **Review Quality Panel** | Cards: Review Iterations (avg, distribution chart), First Pass Approval % with trend arrow. Target: 80% PRs ≤ 2 iterations | `repo_snapshots.review_iterations_avg`, `first_pass_approval_pct` |
| **PR Size Distribution** | Donut chart: % Small / Medium / Large / XL. XL % highlighted if >10% (target breach). Median lines changed. Month-over-month comparison | `repo_snapshots.pr_size_pct_*` |
| **Deployment Panel** | Cards: Deployment Frequency (total + per engineer), Time Between Deployments (avg + median), Failure Rate %. Regularity indicator (std dev of deploy intervals) | `repo_snapshots.deployment_frequency`, `time_between_deploys_hrs`, `deployment_failure_pct` |
| **PR Throughput** | Card: PRs merged/month (total + per engineer). Bot PRs tracked separately. Trend arrow | `repo_snapshots.pr_throughput` |
| **Speed Trends** | Multi-series line chart for all 10 metrics over rolling 3 months. Metric selector dropdown | Historical `repo_snapshots` speed columns |
| **Cross-Venture Benchmark** | For each metric: this venture's value vs portfolio median vs best venture. Color-coded: green (above median), yellow (near), red (below) | Comparison against `venture_snapshots` aggregates |

#### Tab 6: Specifications & Documentation

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Spec Presence** | List: spec directories found, product requirements presence, architecture docs presence | `data_json->'specs_documentation'->'specification_presence'` |
| **Specs-First Workflow** | Evidence card: workflow description, PR pattern evidence | `data_json->'specs_documentation'->'specs_driven_development'` |
| **Process Metrics** | Cards: hotfix rate, rollback rate, PR cycle time, documentation coverage. Each with target comparison | `data_json->'specs_documentation'->'process_quality_metrics'` |

#### Tab 7: Repo Breakdown (multi-repo ventures only)

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Repo Comparison Table** | One row per repo: name, score, classification, delta, weight, bus factor, CI %, LOC | `repo_snapshots` for all repos in this venture |
| **Repo Radar Overlay** | Radar chart with all repos overlaid — shows which repos pull scores up/down | Per-repo dimension scores |
| **Repo Selector** | Click any repo to see its full individual data (renders same tabs but for single repo) | Drill-down to `repo_snapshots.data_json` |

#### Tab 8: Recommendations

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Recommendations List** | Grouped by priority (High/Medium/Low). Each: category, finding, recommendation, impact, status | `recommendations` filtered to this venture's repos |
| **Status Controls** | Each recommendation has a status dropdown (open/in_progress/resolved/wont_fix) + notes field | Updates `recommendations` table with audit log |
| **Resolution Timeline** | Timeline showing when recs were first detected and when resolved | `recommendations.first_seen_run` + `recommendations.resolved_run` |

#### Tab 9: Survey Data (if available)

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Section B Responses** | Latest survey data: AI usage %, process metrics, tooling | `survey_responses` for this venture |
| **Survey Trend** | Quarterly trend for key survey metrics | Historical `survey_responses` |

**Interactions**:
- All tabs are accessible via tab bar or anchor links
- Clicking any score/metric drills into evidence
- "Compare with..." button opens comparison mode with a venture picker
- Annotations: Add note to any data point or section (stored in `annotations` table)

---

### View 3: Venture Comparison (Side-by-Side)

**Purpose**: Compare 2-4 ventures on any dimension. Answers: "How does Vettio compare to Wellows?"

**Components**:

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Overlaid Radar Chart** | All selected ventures on one radar chart. Target as dashed outline. Legend with venture colors | `venture_snapshots` dimension scores |
| **Side-by-Side Scorecards** | Columns = ventures. Rows = 20 sub-dimensions. Cells show score + delta. Color-coded by gap-to-target | `maturity_sub_scores` per venture |
| **Metric Comparison Table** | Any metric from the canonical schema selectable for comparison. Rows: ventures. Columns: selected metrics | `venture_snapshots` + `repo_snapshots.data_json` |
| **Technology Diff** | For each technology category: show where ventures align (green), where they differ (orange) | `technology_inventory` comparison |
| **Winner/Laggard Indicators** | Per dimension: which venture leads, which lags, by how much | Computed from comparison |
| **Annotations** | If any compared venture has annotations on the current run or its metrics, show annotation icons next to the relevant data points. Clicking shows the annotation in a tooltip. Annotations are venture-scoped (each venture's annotations appear in its column) | `annotations` WHERE entity_type IN ('venture', 'snapshot') |
| **Delivery Speed Comparison** | Side-by-side SpeedMatrix metrics for all compared ventures: PR Lead Time decomposition (Coding + Cycle), Review Iterations, First Pass Approval %, Deployment Frequency, PR Size Distribution, Failure Rate. Color-coded: green (best), red (worst). Per-engineer normalization for cross-venture fairness | `venture_snapshots` speed columns for selected ventures |
| **Survey Metrics Comparison** | Side-by-side survey data for compared ventures: AI usage %, process metrics (rework, clarification effort), tooling differences. Only visible when survey data exists for at least one compared venture. Shows "No survey data" placeholder for ventures without responses | `survey_responses` for selected ventures (latest per venture) |

**Interactions**:
- Venture picker: select 2-4 ventures to compare
- Dimension filter: focus on specific dimensions
- Toggle: Show absolute scores / Show deltas / Show gap-to-target
- Click any cell → drills into that venture's detail for that metric
- Add annotation from comparison view → prompts for which venture the note applies to

---

### View 4: Standards Compliance (Gap Analysis)

**Purpose**: Heat map showing every venture's alignment with targets. Answers: "How far are we from the standard?"

**Components**:

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Master Heat Map** | Rows: ventures. Columns: 20 sub-dimensions (grouped by dimension). Cells: color-coded by gap: green (meets/exceeds target), yellow (within 1 of target), red (2+ below target), gray (no target defined). Cells for **critical** severity targets use a bold border to visually distinguish them from **warning** and **info** severity targets. Column headers show a severity icon (e.g., red dot for critical) based on the `targets.severity` value. | `maturity_sub_scores` + `targets` (including `severity` column) + `venture_target_overrides` |
| **KPI Scorecards** | 6 large metric cards: (1) Overall compliance % (sub-dimensions meeting target / total), (2) Standardization % (tech stack alignment), (3) AI-First avg score, (4) Observability coverage %, (5) Hotfix rate (portfolio avg), (6) Zero-coverage ventures (ventures with any sub-dimension = 0) | Computed from multiple tables |
| **Compliance Trend** | Line chart: overall compliance % over time (months on X) | Historical computation |
| **Worst Gaps Table** | Sorted: venture, sub-dimension, current score, target, gap. Largest gaps first. Filterable by dimension | `maturity_sub_scores` with gap computation |
| **Target Definitions Panel** | Expandable panel showing all active targets with their thresholds. Editable (admin function). Shows per-venture overrides | `targets` + `venture_target_overrides` |

**Interactions**:
- Click a heat map cell → drills to that venture's sub-dimension detail with evidence
- Filter by dimension row group
- Filter by status (red only, yellow only)
- Toggle: Show score values in cells / Show gap values / Show color only
- Export heat map as PNG/CSV

---

### View 5: Technology Matrix

**Purpose**: Portfolio-wide technology comparison. Answers: "What tools is each venture using? Where are we fragmented?"

**Components**:

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Comparison Table** | Rows: 20 technology categories (17 developer_tools + 3 AI). Columns: one per venture + "Target" column. Cell content: detected tool names. Color: green=matches target, yellow=partial, red=divergent, gray=N/A | `technology_inventory` + `targets` |
| **Fragmentation Score** | Large number: unique technologies / categories. Lower = more standardized. With trend from previous month | Computed from `technology_inventory` |
| **Standardization Progress Bar** | % of categories where all ventures align on the same tool | Computed |
| **Adoption Tracker** | For each target technology: which ventures have adopted it, which haven't. Progress bar | `technology_inventory` WHERE `matches_target = true` |
| **Technology Timeline** | When was each technology first detected (added) or last seen (removed)? | Historical `technology_inventory` |

**Technology categories**:

| # | Category | Schema Path |
|---|----------|-------------|
| 1 | Languages | `developer_tools.development_environment.languages` |
| 2 | Package Managers | `developer_tools.development_environment.package_managers` |
| 3 | Formatting & Linting | `developer_tools.development_environment.formatting_linting` |
| 4 | Backend Frameworks | `developer_tools.development_environment.backend_frameworks` |
| 5 | ORM / Data Access | `developer_tools.development_environment.orm_data_access` |
| 6 | Test Frameworks | `developer_tools.code_quality_testing.test_frameworks` |
| 7 | CI/CD Tools | `developer_tools.cicd_deployment.cicd_tools` |
| 8 | Cloud Providers | `developer_tools.infrastructure_platform.cloud_providers` |
| 9 | Containerization | `developer_tools.infrastructure_platform.containerization` |
| 10 | IaC Tools | `developer_tools.infrastructure_platform.iac_tools` |
| 11 | Logging | `developer_tools.observability_reliability.logging` |
| 12 | Metrics & Monitoring | `developer_tools.observability_reliability.metrics_monitoring` |
| 13 | Error Tracking | `developer_tools.observability_reliability.error_tracking` |
| 14 | Primary Databases | `developer_tools.databases_storage.primary_databases` |
| 15 | Cache Layers | `developer_tools.databases_storage.cache_layers` |
| 16 | Frontend Framework | `developer_tools.frontend_stack.framework` |
| 17 | Auth Provider | `developer_tools.authentication_identity.auth_provider` |
| 18 | LLM Orchestration | `ai_capabilities.ai_development_stack.llm_orchestration` |
| 19 | Vector Databases | `ai_capabilities.ai_development_stack.vector_databases` |
| 20 | AI Observability | `ai_capabilities.ai_observability.tracing_tools` |

**Expanded categories**: The 20 categories above represent the primary comparison rows (one per canonical schema array field most relevant for standardization). Additional fields from the canonical schema are accessible via the "Show all categories" toggle, which expands to include: meta-frameworks, styling, state management, build tooling, real-time/WebSocket, document/NoSQL databases, object storage, search engines, container orchestration, serverless, API style, payment processing, email/messaging, notification services, analytics, data orchestration, message queues, and task queues. The expanded view adds ~18 more rows. All fields are stored in `technology_inventory` and queryable regardless of display mode.

**Interactions**:
- Click cell → expand to show versions, evidence, detection date
- Toggle: "Primary categories" (20 rows) / "All categories" (~38 rows)
- Filter: show only divergent (red) rows
- Filter by venture tag
- Search for a technology name
- Export as CSV

---

### View 6: Trends & Changes

**Purpose**: Time-series view of any metric for any venture or the portfolio. Answers: "What's improving? What's declining?"

**Components**:

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Primary Trend Chart** | Configurable line chart. X: months. Y: selected metric. Lines: selected ventures (or portfolio avg). Target as dashed horizontal line. Annotation markers for notable events | `venture_snapshots` or `repo_snapshots` over time |
| **Metric Picker** | Categorized dropdown with search. Groups: **Maturity** (total, 5 dimensions, 20 sub-dimensions), **Process** (hotfix rate, rollback rate, PR cycle time, avg reviews), **Code Health** (LOC, source files, dependencies, vulnerabilities), **Activity** (commits, active contributors, bus factor, CI success rate, releases), **AI Stack** (LLM model count, vector DB count, AI observability present). Searchable by metric name. | Column selector mapped to `repo_snapshots` or `venture_snapshots` columns |
| **Dimension Score Panel** | 5 small line charts (one per dimension, 0-20), each showing trend for selected venture(s) with target lines | Historical `venture_snapshots.score_*` |
| **Metric Delta Table** | Full table: metric name, current value, previous value, delta, direction (arrow + color), target, gap | Diff between latest and previous snapshots |
| **Improvements Section** | Green-highlighted cards: metrics that improved this month with magnitude | Positive deltas |
| **Declines Section** | Red-highlighted cards: metrics that declined this month with magnitude | Negative deltas |
| **Technology Changes** | List: technologies added this month (green +), technologies removed (red -), version upgrades (blue ↑). Detection logic: compare `technology_inventory` rows between current and previous run for each repo. Same (category, subcategory) but different technology_name = replacement (shown as "Redis → Memcached"). Same technology_name but different version = upgrade (shown as "Python 3.10 → 3.11"). New (category, subcategory, technology_name) not in previous = adoption. Previous exists but not in current = removal. | Diff of `technology_inventory` between runs |

**Interactions**:
- Metric picker: select any metric to chart
- Venture selector: overlay multiple ventures
- Date range picker: 3m / 6m / 12m / all time / custom
- Toggle: Portfolio average / Individual ventures
- Hover on data point → tooltip with exact values + annotation if exists
- Click annotation marker → shows annotation text

---

### View 7: Contributor & Activity (Labs-wide)

**Purpose**: Engineering velocity, delivery speed, and team health across the entire portfolio.

**Components**:

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Labs-wide Activity Summary** | Cards: total commits (all ventures), total active contributors, average CI success rate, average PR cycle time | Aggregated from `venture_snapshots` |
| **Commit Velocity Chart** | Stacked bar: months on X, commit count on Y, stacked/colored by venture | `data_json->'contributor_metrics'->'commit_velocity_per_month'` |
| **Bus Factor Risk Table** | Table of all ventures: venture name, bus factor, risk level (red/yellow/green), top contributor % concentration | `venture_snapshots.bus_factor_min` |
| **PR Health Comparison** | Table: venture, PR cycle time, avg reviews/PR, merge frequency/week. Sortable. Target comparisons | `repo_snapshots` PR metrics |
| **CI Health Comparison** | Bar chart: CI success rate per venture. Target line at 95% | `venture_snapshots.ci_success_rate_avg` |
| **Active Contributors Trend** | Line chart: active contributors (90d) per venture over time | Historical `repo_snapshots.active_contributors_90d` |

#### Delivery Speed Dashboard (SpeedMatrix)

> Cross-venture benchmarking panel powered by the 10 SpeedMatrix metrics. See [SpeedMatrix.md](./SpeedMatrix.md) for metric definitions and formulas.

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Speed Summary Cards** | 6 KPI cards: Median PR Lead Time, Median PR Cycle Time, Median Coding Time, First Pass Approval %, Deployment Frequency, Deployment Failure % | `venture_snapshots` speed columns |
| **PR Lead Time Decomposition** | Stacked bar per venture: Coding Time (blue) + PR Cycle Time (orange) = PR Lead Time. Median & P90 toggle. Key insight: identifies whether bottleneck is development or review | `venture_snapshots.pr_lead_time_median_hrs`, `coding_time_median_hrs`, `pr_cycle_time_median_hrs` |
| **Review Efficiency Table** | Table: venture, review iterations (avg), first-pass approval %, PR cycle time (median). Sortable. Target: 80% PRs ≤ 2 iterations | `venture_snapshots.review_iterations_avg`, `first_pass_approval_pct` |
| **Deployment Cadence Chart** | Grouped bar: deployment frequency per venture + line overlay for time between deployments. Normalize as deployments/engineer for cross-venture comparison | `venture_snapshots.deployment_frequency`, `time_between_deploys_hrs` |
| **PR Size Distribution** | Stacked bar per venture: % Small / Medium / Large / XL. Target line at <10% XL. Color: green (Small) → red (XL) | `repo_snapshots.pr_size_pct_*` |
| **PR Throughput Comparison** | Bar chart: PRs merged per month per venture. Normalize per engineer. Exclude bot-generated PRs | `venture_snapshots.pr_throughput` |
| **Deployment Failure Rate** | Bar chart per venture. Target line. Color-coded: green (<5%), yellow (5-15%), red (>15%) | `venture_snapshots.deployment_failure_pct` |
| **Speed Trends** | Multi-series line chart: any speed metric trended over rolling 3 months. Metric picker dropdown | Historical `venture_snapshots` speed columns |

**Reporting**: All metrics reported as Median and P90 per month, trended over rolling 3 months per SpeedMatrix spec.

**Interactions**:
- All charts respect global venture filter
- Click any venture in chart → drills to Venture Command Center → Delivery Speed tab
- Sortable tables for quick ranking
- Toggle Median / P90 display mode
- Hover for exact values + month-over-month delta

---

### View 8: Recommendations Tracker (Labs-wide)

**Purpose**: Cross-portfolio recommendation management with automatic lifecycle tracking.

**Components**:

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Summary Cards** | 6 cards: Total Open, High Priority Open, Resolved This Month, New This Month, Avg Days to Resolve, Oldest Unresolved | Aggregated from `recommendations` |
| **Recommendations Table** | Columns: Priority (sortable), Category, Ventures Affected (count + names), Finding, Recommendation, Impact, Status, Assignee, Ticket Link, First Seen, Age (days), Resolved Date | `recommendations` + `recommendation_repos` + `repos` + `ventures` |
| **Grouped View** | Toggle: group by Category, by Venture, by Priority | Client-side grouping |
| **Resolution Trend** | Line chart: open vs resolved recommendations per month | Historical `recommendations` |
| **Status Auto-Tracking Logic** | On ingestion: compare new `data_json` against open recs. If underlying finding resolved → auto-mark "resolved". If manually set to "wont_fix" → leave as-is | Ingestion pipeline |

**Status lifecycle**:
```
[Run N]   Finding detected      → Status: open
[Run N+1] Finding still present → Status: open (or manually set to in_progress)
[Run N+2] Finding resolved      → Status: resolved (auto-detected, resolved_run = N+2)
               OR
          Manual override        → Status: wont_fix (with required notes)
```

**Repo association**: Each recommendation in the LOTL output comes from a specific repo's `data.json` file. During ingestion, the pipeline associates the recommendation with that repo via the `recommendation_repos` junction table. If the same recommendation applies to multiple repos (detected via fuzzy matching on category + finding), all affected repos are linked. The "Ventures Affected" column in the table is computed by grouping repos by venture.

**Interactions**:
- Filter by: priority, category, venture, status, date range
- Click recommendation → expand to show full finding, evidence, affected repos, timeline
- Inline status change with required note for manual overrides (logged to `audit_log`)
- Assign to a person/team (stored in `recommendations.assignee`)
- Link external ticket: paste Jira/Linear/GitHub Issue URL (stored in `recommendations.external_ticket_url`)
- "Create Ticket" button: copies recommendation details to clipboard in this format:
  ```
  **[{Priority}] {Category}**: {Finding}
  **Recommendation**: {Recommendation}
  **Impact**: {Impact}
  **Ventures**: {comma-separated venture names}
  **First detected**: {run_date}
  **Dashboard**: {direct URL to this recommendation}
  ```
- Export as CSV
- Bulk actions: select multiple → change status, assign, link ticket
  - Validation rules: manually-set statuses (`in_progress`, `wont_fix`) are protected from bulk status changes. Bulk "resolve" only applies to recs with status `open`. Bulk "assign" and "link ticket" apply to any status.
  - Confirmation modal shows count of affected items before applying.
- KPI: "% of high-priority recs with assigned owner" shown in summary cards

---

### View 9: Global Search

**Purpose**: Find anything in the dashboard by searching across all entities.

**Search scope**:

| Entity | Searchable Fields |
|--------|-------------------|
| Ventures | name, description, tags |
| Repos | repo_name, repo_url |
| Technologies | technology_name (from `technology_inventory`) |
| Recommendations | finding, recommendation, category |
| Annotations | content |

**Results**: Grouped by entity type with direct links to the relevant view and context.

---

### View 10: Data Upload & Venture Survey

**Purpose**: The primary way ventures submit data to the dashboard. Each venture lead runs the LOTL Claude Code plugin (`lotl-analyzer`) which analyzes their repos and either auto-uploads to the dashboard API or produces output for manual upload. The venture lead is then prompted to fill/update the Section B survey — all in one flow.

**Layout**: Step-by-step wizard (4 steps) with a progress indicator at top: `Upload → Validate → Ingest → Survey`

#### Step 1: Select Venture & Upload Files

| Component | Description |
|-----------|-------------|
| **Venture Selector** | Dropdown listing all registered ventures. The uploader selects which venture this data belongs to. If the venture doesn't exist yet, a "Register New Venture" link opens the Settings → Ventures form inline. |
| **Upload Zone** | Drag-and-drop area (or file picker) accepting: (1) A **ZIP file** of the full `lotl-{DATE}/` directory, OR (2) Individual `data.json` files (one per repo). Accepted formats: `.zip`, `.json`. Max file size: 50 MB. |
| **Upload Instructions** | Collapsible help panel: "After running the `lotl-analyzer` Claude Code plugin, find your output folder at `lotl-{DATE}/`. Zip the entire folder and upload it here, or use the plugin's auto-upload feature. Alternatively, upload individual `data.json` files from `lotl-{DATE}/analysis/{repo-name}/data.json`." |
| **Previous Uploads** | Table below the upload zone showing this venture's upload history: date, uploader, repo count, status (success/partial/failed). Clickable to view details. |

**File handling**:
- **ZIP upload**: Server extracts the archive, locates `manifest.json` and all `analysis/*/data.json` files automatically. Cross-repo files are stored but not required.
- **Individual JSON upload**: User uploads one or more `data.json` files. Server prompts for run date (auto-detected from `metadata.analyzed_at` if present). Multiple files can be uploaded at once for multi-repo ventures.
- **Validation**: Each `data.json` is validated against the canonical schema. Missing required fields trigger warnings (not hard failures). Malformed JSON triggers an error.

#### Step 2: Review & Validate

| Component | Description |
|-----------|-------------|
| **Detected Repos Table** | Table listing each repo found in the upload: repo name, repo URL, commit SHA, analyzed_at timestamp, maturity score (extracted from JSON). Status indicator per repo: green (valid), yellow (warnings), red (errors). |
| **Repo-Venture Mapping** | For each detected repo: if repo_url is already registered → auto-mapped (shown as "Mapped to: Vettio"). If repo_url is new → prompt to confirm: "This repo is new. Add it to {venture}?" with weight input (default 1.0). |
| **Validation Report** | Expandable panel per repo showing: (1) Schema compliance: fields present vs expected, (2) Warnings: missing optional fields, null values where data expected, (3) Errors: malformed JSON, missing required fields (metadata, maturity_scores). |
| **Run Date** | Auto-populated from `manifest.json` or `metadata.analyzed_at`. Editable if auto-detection fails. Warning if a run already exists for this date: "Data for {date} already exists. Uploading will replace the previous data for these repos." |
| **Duplicate Detection** | If repo snapshots already exist for this (run_date, repo) combination, show a warning with options: "Replace existing data" or "Cancel". |

#### Step 3: Confirm & Ingest

| Component | Description |
|-----------|-------------|
| **Summary Card** | Shows: venture name, run date, number of repos, total maturity score (average), number of recommendations detected. |
| **Ingestion Progress** | Real-time progress bar showing ingestion steps: (1) Creating analysis run, (2) Inserting repo snapshots (1/N, 2/N...), (3) Extracting sub-scores, (4) Extracting technology inventory, (5) Processing recommendations, (6) Computing venture aggregates, (7) Done. |
| **Completion Screen** | On success: "Upload complete. 3 repos ingested for Vettio (run: 2026-02-16). Score: 66/100." Primary CTA: **"Next: Update Survey →"** button (large, prominent). Secondary actions: "View Venture Dashboard", "Skip Survey". |
| **Error Handling** | If any repo fails: show which repos succeeded and which failed. Partial ingestion is allowed — successful repos are committed, failed repos are skipped with error details. User can fix and re-upload the failed repos. Survey step is still available even on partial success. |

#### Step 4: Venture Lead Survey (Section B)

**Trigger**: Automatically shown after Step 3 completes. The survey is **optional but prominently prompted** — the primary button after ingestion is "Next: Update Survey →". The venture lead can skip via a secondary "Skip for now" link.

**Frequency**: Prompted on **every monthly upload** to keep data fresh. The survey header shows when the last response was submitted: "Last updated: Jan 16, 2026 (32 days ago)" to encourage updates.

**Layout**: Changed-first design — fields most likely to change are expanded at top, stable fields are collapsed below.

| Section | Placement | Fields | Pre-fill Behavior |
|---------|-----------|--------|-------------------|
| **Quick Update (expanded)** | Top of form, always visible | AI usage %: specs, code, tests, docs. Process %: rework, clarifications, misunderstood requirements. Release health %: hotfixes, rollbacks, incidents. | Pre-filled with previous values. Each field shows previous value as gray placeholder: "Previously: 40%". Slider or number input for easy adjustment. |
| **Team & Process (expanded)** | Below Quick Update | Code review process (human / AI-assisted / both). Deployment strategy (manual / automated / progressive). Primary development agents. Sub-agents used. Documentation availability: architecture docs, design docs, API contracts (yes/no toggles). | Pre-filled. Radio/checkbox selections retain previous choices. |
| **Tooling & Environment (collapsed)** | Collapsed accordion: "Tooling — no changes? Leave collapsed" | IDEs used. Diagramming & visualization tools. Architecture documentation tools. Analytics tools. Issue & project management tools. | Pre-filled. Collapsed by default since these change rarely. If user expands → full edit. Collapse header shows summary: "VS Code, Figma, Linear (3 tools — click to edit)". |
| **Release Strategy (collapsed)** | Collapsed accordion | Blue-Green, Canary, Progressive delivery. | Pre-filled. Collapsed header shows: "Canary releases (click to edit)". |

**Pre-fill logic**:
1. On loading Step 4, query `survey_responses` for the most recent response for this venture
2. If a previous response exists → pre-fill all fields, show "Last updated: {date}" banner
3. If no previous response exists → show empty form with helper text per field
4. Changed fields are highlighted with a blue left-border to show what the user modified this time

**First-time experience** (no previous survey):
- All sections expanded (nothing to collapse)
- Helper text on each field explaining what to enter
- Example values shown as placeholders (e.g., "e.g., 40%")
- Progress indicator: "0 of 4 sections completed"

**Submission**:

| Component | Description |
|-----------|-------------|
| **Change Summary** | Before submitting, show a diff-style summary: "You updated 4 fields: AI code assistance 40% → 55%, Rework % 15% → 10%, ...". Fields unchanged are not listed. If nothing changed: "No changes detected. Submit anyway?" |
| **Submit Button** | "Save Survey Responses" — stores to `survey_responses` table with `survey_date = run_date` from the upload. |
| **Completion** | "All done! Data uploaded and survey updated for Vettio (Feb 2026)." Action buttons: "View Venture Dashboard" → Venture CC with Survey tab active, "Back to Labs" → Labs Command Center. |

**Survey data storage**: Uses the `survey_responses` table (see §3.2 for full DDL). Key columns: `venture_id`, `upload_id` (links to this upload session), `survey_date` (matches LOTL run date), `responses` (full JSONB payload), `changed_fields` (array of fields modified from previous response), `previous_response_id` (links to the previous response for diff tracking).

**Survey response JSONB structure**:
```json
{
  "ai_usage": {
    "specs_ai_generated_pct": 40,
    "code_ai_assisted_pct": 55,
    "tests_ai_generated_pct": 20,
    "docs_ai_generated_pct": 30
  },
  "process": {
    "rework_pct": 10,
    "clarification_effort_pct": 15,
    "misunderstood_requirements_pct": 5,
    "hotfix_release_pct": 5,
    "rollback_release_pct": 2,
    "incident_release_pct": 3
  },
  "documentation_availability": {
    "architecture_docs_available": true,
    "design_docs_available": true,
    "api_contracts_available": true
  },
  "team": {
    "code_review_process": "both_human_and_ai",
    "deployment_strategy": "automated",
    "primary_agents": ["Claude Code", "Cursor"],
    "sub_agents": ["GitHub Copilot"]
  },
  "tooling": {
    "ides": ["VS Code", "Cursor"],
    "diagramming_tools": ["Figma", "Excalidraw"],
    "architecture_tools": ["Mermaid"],
    "analytics_tools": ["PostHog", "Mixpanel"],
    "project_management": ["Linear"]
  },
  "release_strategy": {
    "blue_green": false,
    "canary": true,
    "progressive_delivery": false
  }
}
```

**Skip behavior**: If the user clicks "Skip for now":
- No survey response is stored for this upload
- The upload is marked complete (survey is not required)
- On the Labs Command Center, the venture card shows a subtle indicator: "Survey: not updated this month" in gray text
- Next time this venture uploads, the previous survey response is still shown for pre-fill (skipping doesn't lose old data)

**Upload history & audit**: Every upload is logged in the `uploads` table (see §3.2 for full DDL) for accountability and debugging. Key columns: `venture_id`, `run_id` (linked after successful ingestion), `uploaded_by`, `upload_type` ("zip" or "individual_json"), `status` (pending → processing → complete/partial/failed), `survey_status` (pending/completed/skipped).

**Permissions**: Any user can upload data for any venture (v1 — no RBAC). The upload history shows who uploaded what, providing accountability. In v2, uploads can be restricted to venture-assigned users.

---

### View 11: Settings

**Purpose**: Manage ventures, repos, targets, and system configuration. Accessible from the sidebar.

**Tabs**:

| Tab | Description |
|-----|-------------|
| **Ventures** | List all ventures with name, slug, description, tags, repo count. Add/edit/archive ventures. Cannot delete a venture with existing snapshots (must archive instead). **Add Venture form fields**: Name (required, text), Slug (auto-generated from name, editable, URL-safe, unique), Description (optional, text), Tags (optional, multi-select chip input), GitHub Org (optional, for auto-repo-detection in v2). |
| **Repos** | List all repos grouped by venture. Add/edit repos: URL, name, weight, is_primary. Link/unlink repos to ventures. **Add Repo form fields**: Repo URL (required, validated as GitHub URL), Display Name (auto-populated from URL, editable), Venture (required, dropdown), Weight (default 1.0, number input 0.1-2.0), Is Primary (checkbox, default true). |
| **Targets** | List all target standards. Add/edit/deactivate targets. Per-venture overrides editable inline. Changes logged to `audit_log`. |
| **Upload History** | Full log of all uploads across all ventures: date, uploader, venture, status, repo count. Click to see validation details. |
| **Leaderboard** | Manage engineer roster for the individual leaderboard. Exclude people (bots, departed, contractors), tag people (venture, role, seniority), override primary venture. Excluded engineers do not appear on the leaderboard but their activity still counts in venture-level metrics. |

---

### View 12: Leaderboard (Individual)

**Purpose**: Gamified individual engineer leaderboard. Score all engineers across Disrupt Labs ventures monthly on Speed, Quality, and Collaboration. Answers: "Who are the top-performing engineers this month? How do I compare?"

**Layout**: Summary cards → dimension filter pills → podium (top 3) → full ranking table

**URL state**: `/dashboard?view=leaderboard&month=2026-02&venture=all&dim=composite`

**Tabs**:

#### Tab 1: Individual Leaderboard (Default)

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Period Badge** | "February 2026 — Resets in N days" countdown | Current date vs month end |
| **Summary Cards Row** | (1) Total Engineers (across N ventures), (2) Avg Composite Score (with MoM delta), (3) Badges Earned This Month (count + unique badge types), (4) Perfect Scores (count of 100s in any dimension) | `engineer_scores` + `engineer_badges` for current month |
| **Dimension Filter Pills** | Composite (default), Speed, Quality, Collaboration. Selecting a dimension re-sorts the table and podium by that dimension's score | Client-side re-sort |
| **Podium** | Top 3 engineers displayed as cards: avatar (initials), name, venture, composite score (large), 3 dimension mini-scores, badge icons earned this month | `engineer_scores` ORDER BY selected dimension DESC LIMIT 3 |
| **Ranking Table** | Full list of all non-excluded engineers. Columns: Rank (#), Engineer (avatar + name + venture), Composite score (with bar visualization), Speed, Quality, Collaboration, Badges (icon row), Trend (delta vs previous month: ▲N or ▼N). Sortable by any column. | `engineer_scores` JOIN `engineers` WHERE NOT is_excluded |

**Interactions**:
- Click dimension pill → re-sort table and podium by that dimension
- Click engineer name → opens profile drill-down (inline expandable or modal)
- Global venture filter → filters leaderboard to engineers from selected ventures
- Month picker → select scoring month (default: current)

**Individual Profile Drill-Down** (click engineer name):

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Dimension Scores** | 3 sections (Speed, Quality, Collaboration), each showing 4 underlying metrics: metric name, raw value, threshold bracket, score (0-100) | `engineer_scores` raw metric columns |
| **Badge Collection** | Badges earned this month (highlighted) + historical badges (greyed, with earned month) | `engineer_badges` |
| **Monthly Score History** | Line chart showing composite + 3 dimension scores over last 12 months | `engineer_scores` ORDER BY scoring_month |
| **Venture & Repos** | Primary venture, repos contributed to this month | `engineers` + GitHub data |

#### Tab 2: Badges & Achievements

| Component | Description | Data Source |
|-----------|-------------|-------------|
| **Badge Gallery** | Grid of all available badges. Each card: icon, name, description, condition, earner count this month, rarity % ("12% of engineers earned this") | `badge_definitions` + `engineer_badges` aggregated |
| **Badge Earners** | Click a badge → list of engineers who earned it this month | `engineer_badges` filtered |
| **Badge Leaderboard** | Engineers ranked by total badges earned (all-time) | `engineer_badges` GROUP BY engineer_id |

**Scoring Model**:

Each of the 12 metrics is scored 0-100 using absolute thresholds:

| Dimension | Metric | Source | Direction | 100 | 75 | 50 | 25 |
|-----------|--------|--------|-----------|-----|----|----|-----|
| Speed | PR Lead Time (Median) | SpeedMatrix #1 | Lower | ≤ 24h | ≤ 48h | ≤ 72h | > 72h |
| Speed | Coding Time (Median) | SpeedMatrix #3 | Lower | ≤ 8h | ≤ 16h | ≤ 24h | > 24h |
| Speed | PR Throughput | SpeedMatrix #8 | Higher | ≥ 12/mo | ≥ 8 | ≥ 4 | < 4 |
| Speed | Deployment Frequency | SpeedMatrix #6 | Higher | ≥ 8/mo | ≥ 4 | ≥ 2 | < 2 |
| Quality | First Pass Approval Rate | SpeedMatrix #5 | Higher | ≥ 80% | ≥ 60% | ≥ 40% | < 40% |
| Quality | Review Iterations (Avg) | SpeedMatrix #4 | Lower | ≤ 1.5 | ≤ 2.0 | ≤ 3.0 | > 3.0 |
| Quality | PR Size (% Small) | SpeedMatrix #9 | Higher | ≥ 70% | ≥ 50% | ≥ 30% | < 30% |
| Quality | Deployment Failure Rate | SpeedMatrix #10 | Lower | 0% | ≤ 5% | ≤ 15% | > 15% |
| Collaboration | PR Reviews Given | GitHub API | Higher | ≥ 15/mo | ≥ 10 | ≥ 5 | < 5 |
| Collaboration | Review Cycle Time | SpeedMatrix #2 | Lower | ≤ 4h | ≤ 8h | ≤ 24h | > 24h |
| Collaboration | Cross-repo PRs | GitHub API | Higher | ≥ 4/mo | ≥ 2 | ≥ 1 | 0 |
| Collaboration | Time Between Deployments | SpeedMatrix #7 | Lower | ≤ 24h | ≤ 48h | ≤ 96h | > 96h |

**Dimension Score** = average of 4 metric scores. **Composite** = (Speed + Quality + Collaboration) / 3. Range: 0-100.

**Scoring Pipeline** (runs after each LOTL ingestion, extends existing pipeline):
1. **Detect engineers**: Query `repo_snapshots.data_json` for contributor data. Upsert into `engineers`. Skip excluded.
2. **Extract per-person metrics**: From GitHub API data, extract 12 metrics per engineer per repo. Aggregate across repos.
3. **Score**: Apply threshold tables → 0-100 scores per metric → dimension averages → composite.
4. **Rank**: Sort by composite and each dimension. Assign ranks.
5. **Award badges**: Evaluate badge conditions. Insert into `engineer_badges`.
6. **Store**: Insert `engineer_scores` row per engineer.

---

## 5. Key Visualizations

| Visualization | Used In | Chart Type | Details |
|---------------|---------|------------|---------|
| Portfolio health gauge | Labs Command Center | Radial gauge (0-100) | Colored by classification band |
| 6-month sparkline | Labs CC venture cards | Sparkline (svg inline) | Minimal, no axis labels |
| Classification donut | Labs CC | Donut chart | 4 segments, count + % labels |
| What Changed summary | Labs CC | Auto-generated cards | Green/red icons + text |
| 5-axis radar (overlaid) | Venture CC, Comparison | Radar chart | Current + previous + target layers |
| Scorecard table | Venture CC, Comparison | Table with inline bars | Color-coded gap indicators |
| Stack architecture diagram | Venture CC → Tech tab | Layered block diagram | Frontend/Backend/Data/Infra/AI layers |
| Maturity trend line | Trends | Multi-series line | Configurable metric, venture overlay |
| Sub-dimension heat map | Standards Compliance | Matrix grid | Green/yellow/red cells, grouped columns |
| Technology matrix | Tech Matrix | Colored table | 20 rows × N venture columns |
| Commit velocity stacked bar | Activity | Stacked bar | Months × commit count × venture |
| CI success rate bar | Activity | Grouped bar | Per-venture with 95% target line |
| Recommendation timeline | Recs Tracker | Horizontal timeline | First seen → resolved markers |
| Compliance trend line | Standards | Line chart | % compliance over months |

**Color palette**:

| Usage | Color | Hex |
|-------|-------|-----|
| Primary / Navigation | Blue | `#0066CC` |
| On Target / Meets Standard | Green | `#00CC66` |
| Improved / Positive Delta | Green (light) | `#D4EDDA` |
| Action Needed / Urgency | Orange | `#FF6B35` |
| Near Target / Warning | Yellow/Amber | `#FFC107` |
| Below Target / Critical | Red | `#DC3545` |
| Declined / Negative Delta | Red (light) | `#F8D7DA` |
| Neutral / N/A | Gray | `#6C757D` |
| Background | Light gray | `#F8F9FA` |

**Accessibility**: All color-coded elements also use a secondary indicator (icon, pattern, or label) for color-blind users. Charts use distinct line styles (solid, dashed, dotted) in addition to color.

---

## 6. Data Ingestion Pipeline

```
LOTL Claude Code plugin (`lotl-analyzer`) runs in venture's environment
        │
        ▼
  lotl-{DATE}/ (output folder on user's machine)
  ├── manifest.json
  ├── analysis/
  │   ├── repo-1/data.json
  │   └── repo-2/data.json
  ├── cross-repo/
  └── report.json
        │
        ├──→ Auto-upload: Plugin calls POST /api/ingest directly
        │
        └──→ Manual upload: User opens Dashboard → Upload Data (View 10)
             ├── Step 1: Selects venture + uploads ZIP or data.json files
             ├── Step 2: Reviews validation results + maps repos
             ├── Step 3: Confirms → ingestion runs
             └── Step 4: Fills/updates venture survey (optional, pre-filled)
        │
        ▼
  Ingestion Pipeline (server-side, triggered by upload)
  │
  ├── Step 1: Parse & Validate
  │   ├── Read manifest.json → validate structure
  │   ├── CREATE analysis_run (run_date, tool_version, manifest)
  │   └── Validate each data.json against canonical schema (warn on missing fields)
  │
  ├── Step 2: Per-Repo Ingestion (for each data.json)
  │   ├── a. UPSERT repo → repos table (match on repo_url)
  │   ├── b. Map repo → venture (via repos.venture_id, configured at setup)
  │   ├── c. INSERT repo_snapshot (full data_json + extract denormalized columns)
  │   ├── d. INSERT maturity_sub_scores (20 rows per repo)
  │   └── e. Extract technologies → INSERT INTO technology_inventory
  │
  ├── Step 3: Compute Venture Aggregates
  │   ├── For each venture with repos in this run:
  │   │   ├── Compute weighted average scores across repos (dimensions + sub-dimensions)
  │   │   ├── Compute deltas from previous run (score_total + each dimension)
  │   │   ├── Count open + high-priority recommendations per venture
  │   │   │   (from recommendations + recommendation_repos + repos)
  │   │   ├── Aggregate rollback_rate_avg, hotfix_rate_avg, ci_success_rate_avg
  │   │   └── INSERT INTO venture_snapshots
  │   └── Handle ventures with partial repo data gracefully
  │
  ├── Step 4: Recommendation Lifecycle
  │   ├── For each recommendation in new data.json:
  │   │   ├── Step 4a: Extract repo_id from the source data.json file path
  │   │   ├── Step 4b: Match against existing open recs using this algorithm:
  │   │   │   ├── EXACT match: same (category, repo_id) AND finding text identical → treat as continuation
  │   │   │   ├── FUZZY match: same (category, repo_id) AND finding text ≥ 80% similar
  │   │   │   │   (Levenshtein ratio) → treat as continuation (update finding text to latest)
  │   │   │   └── NO match → INSERT new recommendation with status='open'
  │   │   └── Step 4c: Populate recommendation_repos junction:
  │   │       └── INSERT (recommendation_id, repo_id) for each affected repo
  │   └── For each previously-open rec NOT matched by any new recommendation:
  │       ├── If status='open' → UPDATE status='resolved', resolved_run=current, status_changed_by='auto'
  │       └── If status='in_progress' or 'wont_fix' (manually set) → no change (respect manual override)
  │
  └── Step 5: Post-Ingestion
      ├── Log ingestion summary to audit_log
      └── Generate "What Changed" diff for Labs Command Center
```

**Ingestion trigger options**:
- **Primary: Claude Code plugin auto-upload** — the `lotl-analyzer` plugin runs the analysis and calls `POST /api/ingest` directly, uploading results to the dashboard without manual steps. The plugin is shared with each venture team via Claude Code's plugin distribution.
- **Alternative: Dashboard Upload UI** (View 10) — venture lead manually uploads the plugin's output through the browser. Useful as a fallback or when reviewing data before ingestion.
- **Alternative: REST API** — `POST /api/ingest` with multipart file upload. Enables CI integration (GitHub Action triggers the plugin then posts output to the API endpoint). See §7 for full API specification.

**Venture-repo mapping**: Pre-configured in the `ventures` + `repos` tables.

**Onboarding a new venture**:
1. Go to **Settings → Ventures** → click "Add Venture" → enter name, slug, description, tags → save
2. Go to **Settings → Repos** → click "Add Repo" → enter URL, select venture, set weight → save
3. Share the `lotl-analyzer` Claude Code plugin with the venture team
4. Venture team runs the plugin → data auto-uploads to the dashboard → done

Alternatively, during the upload flow (View 10, Step 2), if a repo URL from the uploaded data doesn't match any registered repo, the dashboard prompts: "This repo is new. Add it to {venture}?" — so repos can be registered inline during upload without visiting Settings first.

**Auto-detection** (future): If all repos for a venture share a GitHub org (e.g., `disrupt-gt/*`), the ingestion pipeline can auto-assign repos to ventures based on org name. This is a v2 enhancement.

**Schema evolution**: When the LOTL canonical schema adds new fields, the `data_json` JSONB column stores them automatically. New denormalized columns or `technology_inventory` categories require a migration + ingestion pipeline update.

---

## 7. REST API Specification

The dashboard exposes a REST API for programmatic data ingestion (CI integration, CLI wrapper).

### `POST /api/ingest`

Accepts LOTL output and runs the full ingestion pipeline.

**Authentication** (v1): API key passed via `Authorization: Bearer <api-key>` header. Keys are managed in Settings. No RBAC in v1.

**Request**: `multipart/form-data`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `venture_slug` | string | Yes | Slug of the venture (must exist in `ventures` table) |
| `files` | file(s) | Yes | One or more files: a single `.zip` of the `lotl-{DATE}/` directory, OR individual `data.json` files |
| `run_date` | string (YYYY-MM-DD) | No | Override run date. Auto-detected from `manifest.json` or `metadata.analyzed_at` if omitted |
| `uploaded_by` | string | No | Identifier of the uploader (CI job name, email, etc.) |

**Response** (success — `201 Created`):
```json
{
  "status": "complete",
  "run_id": "uuid",
  "run_date": "2026-02-16",
  "venture": "vettio",
  "repos_ingested": 3,
  "repos_failed": 0,
  "score_total": 66,
  "classification": "AI-Enabled",
  "recommendations_new": 2,
  "recommendations_resolved": 1,
  "upload_id": "uuid",
  "dashboard_url": "/dashboard?view=venture&ventures=vettio&run=2026-02-16"
}
```

**Response** (partial success — `207 Multi-Status`):
```json
{
  "status": "partial",
  "run_id": "uuid",
  "repos_ingested": 2,
  "repos_failed": 1,
  "errors": [
    {
      "repo": "vettio-admin",
      "error": "Missing required field: maturity_scores",
      "file": "analysis/vettio-admin/data.json"
    }
  ]
}
```

**Error responses**:

| Code | Condition | Body |
|------|-----------|------|
| `400 Bad Request` | Invalid venture_slug, no files, malformed JSON | `{"error": "description", "details": [...]}` |
| `401 Unauthorized` | Missing or invalid API key | `{"error": "Invalid API key"}` |
| `404 Not Found` | Venture slug doesn't exist | `{"error": "Venture 'xyz' not found"}` |
| `409 Conflict` | Data for this (run_date, repo) already exists | `{"error": "Duplicate run", "existing_run_id": "uuid", "hint": "Add ?replace=true to overwrite"}` |
| `413 Payload Too Large` | Upload exceeds 50 MB | `{"error": "File too large. Max 50 MB"}` |
| `422 Unprocessable Entity` | Schema validation failures on all files | `{"error": "All files failed validation", "details": [...]}` |

**Query parameters**:
- `?replace=true` — overwrite existing data for the same (run_date, repo) combination
- `?dry_run=true` — validate files without ingesting; returns validation report

### `GET /api/ventures`

Returns list of ventures for CLI/CI tooling.

```json
{
  "ventures": [
    {"slug": "vettio", "name": "Vettio", "repo_count": 3},
    {"slug": "wellows", "name": "Wellows", "repo_count": 2}
  ]
}
```

### `GET /api/runs?venture=vettio`

Returns recent runs for a venture.

```json
{
  "runs": [
    {"run_id": "uuid", "run_date": "2026-02-16", "score_total": 66, "status": "complete"},
    {"run_id": "uuid", "run_date": "2026-01-16", "score_total": 62, "status": "complete"}
  ]
}
```

### `GET /api/speed-metrics?venture=vettio&range=6m`

Returns delivery speed metrics (SpeedMatrix) for a venture or portfolio. See [SpeedMatrix.md](./SpeedMatrix.md) for metric definitions.

**Query parameters**: `venture` (slug, optional — omit for portfolio), `range` (3m|6m|12m|all), `run` (specific run date).

```json
{
  "venture": "vettio",
  "run_date": "2026-02-16",
  "metrics": {
    "pr_lead_time": {"median_hrs": 42.5, "p90_hrs": 96.0},
    "pr_cycle_time": {"median_hrs": 18.2, "p90_hrs": 48.0},
    "coding_time": {"median_hrs": 24.3, "p90_hrs": 72.0},
    "review_iterations": {"avg": 1.8, "pct_lte_2": 82},
    "first_pass_approval_pct": 45.0,
    "deployment_frequency": {"total": 18, "per_engineer": 2.25},
    "time_between_deployments": {"avg_hrs": 40.0, "median_hrs": 36.0},
    "pr_throughput": {"total": 42, "per_engineer": 5.25},
    "pr_size_distribution": {"small_pct": 55, "medium_pct": 30, "large_pct": 10, "xl_pct": 5},
    "deployment_failure_pct": 5.5
  },
  "trend": [
    {"run_date": "2026-01-16", "pr_lead_time_median_hrs": 48.0, "...": "..."},
    {"run_date": "2026-02-16", "pr_lead_time_median_hrs": 42.5, "...": "..."}
  ],
  "portfolio_benchmark": {
    "pr_lead_time_median_hrs": {"portfolio_median": 50.0, "best": 30.0},
    "deployment_frequency": {"portfolio_median": 12, "best": 25}
  }
}
```

### `GET /api/speed-metrics/compare?ventures=vettio,wellows`

Returns side-by-side speed metrics for 2-4 ventures for cross-venture benchmarking.

### `GET /api/leaderboard?month=2026-02&venture=all`

Returns individual leaderboard for the specified month, optionally filtered by venture.

**Query parameters**: `month` (YYYY-MM, default: current), `venture` (slug or "all"), `dim` (sort dimension: composite|speed|quality|collaboration, default: composite).

```json
{
  "month": "2026-02",
  "total_engineers": 24,
  "avg_composite": 68,
  "avg_composite_delta": 3,
  "badges_earned": 15,
  "perfect_scores": 2,
  "engineers": [
    {
      "rank": 1,
      "github_username": "jsmith",
      "display_name": "John Smith",
      "venture": "Vettio",
      "score_composite": 92,
      "score_speed": 95,
      "score_quality": 88,
      "score_collaboration": 93,
      "delta_composite": 5,
      "badges": ["speed_demon", "triple_threat"]
    }
  ]
}
```

### `GET /api/leaderboard/:github_username`

Returns individual profile detail for one engineer.

```json
{
  "github_username": "jsmith",
  "display_name": "John Smith",
  "venture": "Vettio",
  "scores": {
    "composite": 92,
    "speed": { "score": 95, "metrics": { "pr_lead_time_median_hrs": 18.5, "coding_time_median_hrs": 6.2, "pr_throughput": 14, "deployment_frequency": 10 } },
    "quality": { "score": 88, "metrics": { "first_pass_approval_pct": 82.0, "review_iterations_avg": 1.4, "pr_size_pct_small": 75.0, "deployment_failure_pct": 2.0 } },
    "collaboration": { "score": 93, "metrics": { "pr_reviews_given": 18, "review_cycle_time_hrs": 3.5, "cross_repo_prs": 5, "time_between_deploys_hrs": 20.0 } }
  },
  "badges_current": ["speed_demon", "triple_threat"],
  "badges_historical": [{"key": "review_champion", "month": "2026-01"}],
  "ai_commit_pct": 62.0
}
```

### `GET /api/leaderboard/:github_username/history`

Returns 12-month score history for trend charts.

```json
{
  "github_username": "jsmith",
  "history": [
    {"month": "2026-01", "composite": 87, "speed": 90, "quality": 82, "collaboration": 89},
    {"month": "2026-02", "composite": 92, "speed": 95, "quality": 88, "collaboration": 93}
  ]
}
```

### `GET /api/badges?month=2026-02`

Returns all badges earned in the specified month with rarity percentages.

```json
{
  "month": "2026-02",
  "total_engineers": 24,
  "badges": [
    {"key": "speed_demon", "name": "Speed Demon", "category": "dimension", "earners": 3, "rarity_pct": 12.5},
    {"key": "review_champion", "name": "Review Champion", "category": "metric", "earners": 5, "rarity_pct": 20.8}
  ]
}
```

### `GET /api/badges/definitions`

Returns the full badge catalog.

### `GET /api/engineers`

Returns the engineer roster for admin management.

### `PUT /api/engineers/:id`

Updates an engineer record (exclude, tag, override venture). Changes logged to `audit_log`.

---

## 8. Migration Strategy (Existing Data)

For ventures with existing flat-file LOTL data (pre-dashboard), a one-time migration imports historical data:

**Migration script** (`scripts/migrate-historical.sh`):

1. **Discover**: Scan for existing `lotl-{DATE}/` directories across ventures
2. **Register ventures**: For each venture directory, create a `ventures` row (prompt for name, slug, tags if not already registered)
3. **Register repos**: For each `analysis/{repo-name}/data.json`, create a `repos` row linked to the venture
4. **Ingest chronologically**: Process each `lotl-{DATE}/` directory in date order (oldest first), calling the standard ingestion pipeline for each. This ensures deltas and recommendation lifecycle tracking build up correctly
5. **Compute snapshots**: `venture_snapshots` are computed per run, building the historical trend data
6. **Verify**: After migration, run validation: count of `analysis_runs` should match count of `lotl-{DATE}/` directories found

**Expected outcome**: After migration, the Trends view shows full historical data from the first LOTL run, and "What Changed" diffs are available between consecutive months.

**Re-run support**: The migration script is idempotent — running it again skips already-ingested runs (matched on `run_date` uniqueness).

---

## 9. Performance & Operations

### Performance

| Requirement | Target |
|-------------|--------|
| Initial page load | < 2 seconds |
| View switch (client-side navigation) | < 500ms |
| Filter change (re-query) | < 1 second |
| Full-text search results | < 500ms |
| Data ingestion (per run, ~10 repos) | < 30 seconds |

### Data Retention

| Data Type | Retention |
|-----------|-----------|
| Repo snapshots (full data_json) | 24 months |
| Venture snapshots (aggregates) | Indefinite |
| Maturity sub-scores | 24 months |
| Technology inventory | 24 months |
| Recommendations | Indefinite |
| Audit log | 12 months |
| Annotations | Indefinite |

### Scale Targets

| Dimension | v1 Target | Design For |
|-----------|-----------|------------|
| Ventures | 2-5 | 15+ |
| Repos per venture | 1-3 | 10+ |
| Monthly runs retained | 12 | 24+ |
| Concurrent users | 5 | 20+ |

### Schema Evolution

When the LOTL canonical schema adds new fields:
1. `data_json` JSONB stores them automatically — no migration needed for storage
2. New dashboard visualizations for the field require a frontend update
3. New denormalized columns require a DB migration + ingestion pipeline update
4. The `technology_inventory` extraction logic should be updated for new categories

### UI States

Every view must handle four states:

| State | Behavior |
|-------|----------|
| **Loading** | Skeleton placeholders matching the layout of the final content (not spinners). Charts show gray placeholder areas. Tables show shimmer rows. Cards show placeholder blocks. |
| **Empty** | Contextual empty state with guidance. Examples: (1) Labs CC with no ventures: "No ventures onboarded yet. Go to Settings → Ventures to add your first venture." (2) Venture CC with no runs: "No data uploaded for {venture}. Upload LOTL output to get started." (3) Trends view with single run: "At least 2 runs needed for trends. Upload next month's data to see changes." (4) Recs Tracker with no recs: "No recommendations. All ventures are fully optimized!" |
| **Error** | Red banner at the top of the affected component (not a full-page error). Shows: error message, retry button, and "Contact support" link. Example: "Failed to load venture data. [Retry] [View Details]". Details expand to show the API error. Other components on the page remain functional. |
| **Partial Data** | When some ventures have data and others don't (common during initial rollout): show available data with a subtle banner — "{N} of {M} ventures have data for this run". Ventures without data show "No data" in their cells/cards (not hidden). |

### Backup & Recovery

| Aspect | Strategy |
|--------|----------|
| **Database backups** | Supabase: automatic daily backups (7-day retention, included). Self-hosted: pg_dump cron job, daily, 30-day retention to S3. |
| **Point-in-time recovery** | Supabase Pro: PITR enabled. Self-hosted: WAL archiving to S3. |
| **Data re-ingestion** | Any run can be re-ingested from the original ZIP/JSON files (uploaded files are stored in object storage for 90 days). Re-ingestion replaces the existing run data. |
| **Disaster recovery** | Full database restore from latest backup. Maximum data loss: 24 hours (last backup). RTO: 1 hour. |

---

## 10. Testing Strategy

### 10.1 Testing Layers

| Layer | Scope | Tooling | Coverage Target |
|-------|-------|---------|-----------------|
| **Unit** | Pure functions, data transformations, utility helpers | Vitest | >= 90% |
| **Component** | Individual React components in isolation (render, props, state) | Vitest + React Testing Library | >= 80% |
| **Integration** | API routes, database queries, ingestion pipeline end-to-end | Vitest + Supertest + test database | >= 85% |
| **E2E / Flow** | Full user workflows through the browser | Playwright | Critical paths 100% |

### 10.2 Unit Tests

Pure logic that must be unit-tested:

| Module | Key Functions |
|--------|---------------|
| **Score aggregation** | Weighted average computation, classification band assignment, delta calculation |
| **Recommendation matching** | Exact match, fuzzy match (Levenshtein >= 80%), no-match → new rec |
| **Technology diffing** | Adoption, removal, replacement, and version upgrade detection between runs |
| **Filter/URL state** | Serialize filter state → URL params, parse URL params → filter state (round-trip) |
| **Target evaluation** | Operators (`>=`, `<=`, `==`, `contains`, `not_empty`) applied to metric values |
| **Venture aggregation** | Multi-repo weighted averages for scores, sub-dimensions, and key metrics |
| **Survey diff** | Detect changed fields between current and previous survey response |
| **Data validation** | Canonical schema validation — required fields, type checks, warning vs error classification |

### 10.3 Component Tests

Each dashboard component tested for:
- Correct rendering with valid data
- Empty state rendering (no data)
- Loading state (skeleton placeholders)
- Error state (error banner, retry button)
- Partial data state (some ventures missing)

**Priority components** (test first):

| Component | Key Assertions |
|-----------|---------------|
| Venture Card | Score gauge, classification badge, delta arrow color, sparkline renders |
| Scorecard Table | 20 rows grouped by dimension, correct color-coding by gap-to-target |
| Radar Chart | 5 axes rendered, current/previous/target overlays, axis labels show scores |
| Heat Map Cell | Color matches gap severity, bold border for critical targets |
| Filter Bar | Venture multi-select updates URL, date range presets, compare mode toggle |
| Recommendations Table | Grouping toggles, status dropdown persists, bulk action validation |
| Upload Wizard | Step progression, file validation feedback, progress bar states |
| Survey Form | Pre-fill from previous response, changed-field highlighting, collapsed sections |

### 10.4 Integration Tests

#### API Route Tests

Each endpoint tested against a seeded test database:

| Endpoint | Test Cases |
|----------|------------|
| `POST /api/ingest` | Valid ZIP → 201, valid JSON → 201, invalid venture slug → 404, duplicate run → 409, `?replace=true` → 201 overwrites, `?dry_run=true` → validates without persisting, malformed JSON → 422, oversized file → 413 |
| `GET /api/ventures` | Returns all ventures with repo counts |
| `GET /api/runs?venture=` | Returns runs sorted by date descending, 404 for unknown venture |

#### Ingestion Pipeline Tests

End-to-end pipeline tests using fixture `data.json` files:

| Test Case | Assertion |
|-----------|-----------|
| Single-repo ingestion | `repo_snapshots` row created, denormalized columns populated, `maturity_sub_scores` (20 rows), `technology_inventory` rows extracted |
| Multi-repo venture | `venture_snapshots` aggregated with correct weighted averages |
| Delta computation | Second run produces correct `delta_score_*` values |
| Recommendation lifecycle | New rec → `open`; same finding next run → stays `open`; finding disappears → auto-`resolved` |
| Recommendation fuzzy match | Finding text changed slightly (>= 80% similar) → treated as continuation, not new rec |
| Manual override protection | `in_progress` and `wont_fix` recs not auto-resolved |
| Technology extraction | All 20 categories extracted, `matches_target` computed correctly |
| Duplicate run handling | Re-ingestion with `replace=true` overwrites previous snapshot data |
| Partial failure | 2 of 3 repos valid → 2 ingested, 1 skipped, venture aggregates computed from successful repos |

#### Database Query Tests

Verify key query patterns (from §3.5) return expected results against seeded data:
- Month-on-month venture trend query
- Portfolio health over time query
- Technology search (`ILIKE`) query
- Critical gaps (sub-dimensions <= 1) query
- "What changed this month" delta query

### 10.5 E2E / Flow Tests

Full browser-driven flows covering the critical user paths:

| Flow | Steps | Assertions |
|------|-------|------------|
| **Upload → Dashboard** | Open Upload → select venture → upload ZIP → validate → ingest → verify venture card on Labs CC shows new score | Ingestion completes, score visible, "What Changed" panel reflects new data |
| **Upload → Survey** | Complete upload → click "Next: Update Survey" → modify AI usage % → submit → verify Survey tab shows updated values | Survey stored, changed fields highlighted, trend updated |
| **Labs → Venture drill-down** | Open Labs CC → click venture card → verify Venture CC loads → click Maturity tab → click sub-dimension → verify evidence expands | Breadcrumbs update, URL updates, data matches |
| **Comparison flow** | Select 2 ventures in filter bar → enable Compare Mode → verify side-by-side radar, scorecards, tech diff render | Both ventures' data displayed, winner/laggard indicators correct |
| **Standards compliance** | Open Standards view → verify heat map renders → click red cell → verify drill-down shows evidence and recommendations | Cell colors match gap computation, drill-down loads |
| **Recommendation lifecycle** | Upload run with new finding → verify rec appears as `open` → manually set to `in_progress` → upload next run without finding → verify stays `in_progress` (not auto-resolved) | Manual override respected |
| **Filter + URL state** | Apply venture filter + date range + run → copy URL → open in new tab → verify identical dashboard state | All filters restored from URL |
| **Global search** | Press `Cmd+K` → search technology name → click result → verify navigated to correct view with context | Search returns grouped results, navigation works |
| **Settings CRUD** | Add venture → add repo → set target → verify all appear in respective Settings tabs | Data persists, slugs auto-generated |

### 10.6 Test Data & Fixtures

| Fixture | Contents | Used By |
|---------|----------|---------|
| `fixtures/ventures.sql` | 3 ventures (Vettio, Wellows, Disrupt) with repos and tags | All integration + E2E tests |
| `fixtures/runs/` | 3 monthly runs with `data.json` per repo (realistic canonical schema data) | Ingestion pipeline, delta, trend tests |
| `fixtures/targets.sql` | Full target seed (maturity, process, technology) | Standards compliance, target evaluation tests |
| `fixtures/recommendations.sql` | Open, in_progress, resolved, and wont_fix recs across ventures | Recommendation lifecycle, tracker view tests |
| `fixtures/survey_responses.sql` | 2 months of survey data for pre-fill and trend tests | Survey form, comparison tests |

**Test database**: Each integration test suite runs against an isolated PostgreSQL instance (Supabase local via Docker or `pg_tmp`). Database is seeded before each suite and torn down after.

### 10.7 CI Integration

```
┌─────────────────────────────────────────────┐
│ CI Pipeline (runs on every PR)              │
│                                             │
│  1. Lint + Type Check (ESLint + TypeScript) │
│  2. Unit Tests (Vitest, parallel)           │
│  3. Component Tests (Vitest + RTL)          │
│  4. Integration Tests (Vitest + test DB)    │
│  5. E2E Tests (Playwright, 3 workers)       │
│  6. Coverage Report → fail if below target  │
│                                             │
│  Gate: all steps must pass to merge         │
└─────────────────────────────────────────────┘
```

**Coverage enforcement**: CI fails the build if coverage drops below the targets defined in §10.1. Coverage reports are posted as PR comments.

**E2E test environment**: Playwright tests run against a local build with a seeded test database. No external service dependencies.

---

## 11. Deployment

### 11.1 Container Architecture

The application is packaged as Docker containers for consistent local development, CI, and production environments.

```
┌─────────────────────────────────────────────────────────┐
│  Docker Compose (local / staging)                       │
│                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │   app         │  │   db         │  │   storage    │  │
│  │   Next.js     │  │   PostgreSQL │  │   MinIO      │  │
│  │   Port: 3000  │  │   Port: 5432 │  │   Port: 9000 │  │
│  │               │  │   (Seeded)   │  │   (S3-compat)│  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  │
│         │                  │                  │          │
│         └──────────────────┴──────────────────┘          │
│                     docker network                       │
└─────────────────────────────────────────────────────────┘
```

| Service | Image | Purpose |
|---------|-------|---------|
| **app** | Custom (`Dockerfile`) | Next.js application — dashboard UI + API routes + ingestion pipeline |
| **db** | `postgres:16-alpine` | PostgreSQL database with full DDL from §3.2 applied on init |
| **storage** | `minio/minio` | S3-compatible object storage for uploaded ZIP/JSON files (local substitute for S3/Supabase Storage) |

### 11.2 Dockerfile (Application)

```dockerfile
# ---- Build stage ----
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- Production stage ----
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN addgroup -S lotl && adduser -S lotl -G lotl
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

USER lotl
EXPOSE 3000
CMD ["node", "server.js"]
```

**Key decisions**:
- Multi-stage build — builder stage installs all deps and compiles; production image contains only the standalone Next.js output
- Non-root user (`lotl`) for security
- Alpine base for minimal image size (~150 MB final)
- Next.js `output: "standalone"` mode — no `node_modules` in production image

### 11.3 Docker Compose (Local Development)

```yaml
# docker-compose.yml
services:
  app:
    build:
      context: .
      dockerfile: Dockerfile
      target: builder          # use builder stage for hot-reload in dev
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://lotl:lotl@db:5432/lotl
      STORAGE_ENDPOINT: http://storage:9000
      STORAGE_BUCKET: uploads
      STORAGE_ACCESS_KEY: minioadmin
      STORAGE_SECRET_KEY: minioadmin
    volumes:
      - ./src:/app/src          # hot-reload source changes
      - ./public:/app/public
    depends_on:
      db:
        condition: service_healthy
      storage:
        condition: service_started
    command: npm run dev

  db:
    image: postgres:16-alpine
    ports:
      - "5432:5432"
    environment:
      POSTGRES_DB: lotl
      POSTGRES_USER: lotl
      POSTGRES_PASSWORD: lotl
    volumes:
      - ./db/init:/docker-entrypoint-initdb.d   # DDL + seed data
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U lotl"]
      interval: 5s
      timeout: 3s
      retries: 5

  storage:
    image: minio/minio
    ports:
      - "9000:9000"
      - "9001:9001"             # MinIO console
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    volumes:
      - storagedata:/data
    command: server /data --console-address ":9001"

volumes:
  pgdata:
  storagedata:
```

**Developer workflow**:
```
docker compose up              # start all services
docker compose up -d db        # start DB only (for running app outside Docker)
docker compose down -v         # tear down + wipe volumes
docker compose exec db psql -U lotl   # connect to DB shell
```

### 11.4 Database Initialization

The `db/init/` directory is mounted into the PostgreSQL container's `docker-entrypoint-initdb.d/` and executed in alphabetical order on first startup:

| File | Contents |
|------|----------|
| `001-schema.sql` | Full DDL from §3.2 (tables, indexes, constraints) |
| `002-targets.sql` | Target seed data from Appendix B |
| `003-dev-seed.sql` | Development-only sample data: 3 ventures, repos, 2 runs, snapshots, recommendations (excluded from production) |

### 11.5 Docker Compose (Test)

Separate compose file for CI and local test runs with isolated data:

```yaml
# docker-compose.test.yml
services:
  db-test:
    image: postgres:16-alpine
    ports:
      - "5433:5432"            # different port to avoid conflicts
    environment:
      POSTGRES_DB: lotl_test
      POSTGRES_USER: lotl
      POSTGRES_PASSWORD: lotl
    volumes:
      - ./db/init/001-schema.sql:/docker-entrypoint-initdb.d/001-schema.sql
      - ./db/init/002-targets.sql:/docker-entrypoint-initdb.d/002-targets.sql
    tmpfs:
      - /var/lib/postgresql/data   # RAM-backed for speed, discarded after run
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U lotl"]
      interval: 3s
      timeout: 2s
      retries: 5

  storage-test:
    image: minio/minio
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    tmpfs:
      - /data
    command: server /data
```

**Usage in CI** (see §10.7):
```
docker compose -f docker-compose.test.yml up -d
npm run test:integration
npm run test:e2e
docker compose -f docker-compose.test.yml down
```

### 11.6 Production Deployment

Two supported production paths:

#### Option A: Supabase + Vercel (Recommended for v1)

```
┌──────────┐     ┌──────────────┐     ┌─────────────────┐
│  Vercel   │────▶│  Supabase    │     │  Supabase       │
│  (App)    │     │  (PostgreSQL)│     │  Storage (S3)   │
│           │     │              │     │  (Upload files) │
└──────────┘     └──────────────┘     └─────────────────┘
```

- **App**: Vercel deploys the Next.js app from the Docker build output (or native Vercel build)
- **Database**: Supabase managed PostgreSQL — apply `001-schema.sql` and `002-targets.sql` via Supabase migrations
- **Storage**: Supabase Storage for uploaded ZIP/JSON files
- **No Docker in production** — Vercel handles containerization internally

#### Option B: Self-Hosted (Docker)

For teams requiring full infrastructure control:

```
┌─────────────────────────────────────────────────────────┐
│  Host (VPS / EC2 / on-prem)                             │
│                                                         │
│  docker-compose.prod.yml                                │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │   app         │  │   db         │  │   storage    │  │
│  │   Next.js     │  │   PostgreSQL │  │   MinIO      │  │
│  │   Port: 3000  │  │   Port: 5432 │  │   Port: 9000 │  │
│  │   (2 replicas)│  │   (persisted)│  │   (persisted)│  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  │
│         │                  │                  │          │
│  ┌──────┴──────────────────┴──────────────────┘         │
│  │                                                      │
│  ┌──────────────┐                                       │
│  │   nginx       │  ← reverse proxy, TLS termination    │
│  │   Port: 443   │                                      │
│  └──────────────┘                                       │
└─────────────────────────────────────────────────────────┘
```

```yaml
# docker-compose.prod.yml
services:
  app:
    image: ghcr.io/<org>/lotl-dashboard:${TAG:-latest}
    restart: always
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://lotl:${DB_PASSWORD}@db:5432/lotl
      STORAGE_ENDPOINT: http://storage:9000
      STORAGE_BUCKET: uploads
      STORAGE_ACCESS_KEY: ${STORAGE_ACCESS_KEY}
      STORAGE_SECRET_KEY: ${STORAGE_SECRET_KEY}
      API_KEY_HASH: ${API_KEY_HASH}
      NODE_ENV: production
    depends_on:
      db:
        condition: service_healthy
    deploy:
      replicas: 2
      resources:
        limits:
          memory: 512M
          cpus: "1.0"

  db:
    image: postgres:16-alpine
    restart: always
    environment:
      POSTGRES_DB: lotl
      POSTGRES_USER: lotl
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./db/backups:/backups
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U lotl"]
      interval: 10s
      timeout: 5s
      retries: 5
    deploy:
      resources:
        limits:
          memory: 1G
          cpus: "1.0"

  storage:
    image: minio/minio
    restart: always
    environment:
      MINIO_ROOT_USER: ${STORAGE_ACCESS_KEY}
      MINIO_ROOT_PASSWORD: ${STORAGE_SECRET_KEY}
    volumes:
      - storagedata:/data
    command: server /data

  nginx:
    image: nginx:alpine
    restart: always
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/certs:/etc/nginx/certs:ro
    depends_on:
      - app

volumes:
  pgdata:
  storagedata:
```

### 11.7 CI/CD Pipeline

```
┌──────────────────────────────────────────────────────────────┐
│  GitHub Actions (triggered on push / PR)                     │
│                                                              │
│  ┌─── PR Branch ──────────────────────────────────────────┐  │
│  │ 1. Lint + Type Check                                   │  │
│  │ 2. docker compose -f docker-compose.test.yml up -d     │  │
│  │ 3. Unit + Component Tests                              │  │
│  │ 4. Integration Tests (against test DB)                 │  │
│  │ 5. Build Docker image (verify build succeeds)          │  │
│  │ 6. E2E Tests (Playwright against built image)          │  │
│  │ 7. Coverage check → fail if below threshold            │  │
│  │ 8. docker compose -f docker-compose.test.yml down      │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                              │
│  ┌─── main branch (after merge) ─────────────────────────┐  │
│  │ 1. Build production Docker image                       │  │
│  │ 2. Tag: ghcr.io/<org>/lotl-dashboard:<sha-short>       │  │
│  │ 3. Push to GitHub Container Registry                   │  │
│  │ 4. Run DB migrations (Supabase CLI or direct SQL)      │  │
│  │ 5. Deploy:                                             │  │
│  │    ├─ Option A: Vercel auto-deploys from main          │  │
│  │    └─ Option B: SSH → docker compose pull && up -d     │  │
│  │ 6. Smoke test: curl health endpoint                    │  │
│  │ 7. Tag image as :latest on success                     │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

**Image tagging strategy**:

| Tag | When Applied | Purpose |
|-----|-------------|---------|
| `:<sha-short>` | Every main build | Immutable, traceable to exact commit |
| `:latest` | After smoke test passes | Rolling tag for `docker compose pull` |
| `:v4.0.0` | Manual release | Semver for milestone releases |

### 11.8 Health Check & Rollback

**Health endpoint**: `GET /api/health`

```json
{
  "status": "ok",
  "version": "4.0.0",
  "commit": "abc1234",
  "db": "connected",
  "storage": "connected",
  "uptime_seconds": 86400
}
```

**Rollback procedure** (self-hosted):
```bash
# Roll back to previous known-good image
docker compose -f docker-compose.prod.yml pull app
TAG=<previous-sha> docker compose -f docker-compose.prod.yml up -d app
```

**Database rollback**: Each migration in `db/migrations/` includes a corresponding `down.sql`. Rollback is manual: `psql -f db/migrations/<version>-down.sql`.

### 11.9 Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `STORAGE_ENDPOINT` | Yes | — | S3-compatible storage URL |
| `STORAGE_BUCKET` | Yes | `uploads` | Bucket name for uploaded files |
| `STORAGE_ACCESS_KEY` | Yes | — | Storage access key |
| `STORAGE_SECRET_KEY` | Yes | — | Storage secret key |
| `API_KEY_HASH` | Yes (prod) | — | Bcrypt hash of the ingestion API key |
| `NODE_ENV` | No | `development` | `development` / `production` / `test` |
| `PORT` | No | `3000` | Application port |
| `LOG_LEVEL` | No | `info` | `debug` / `info` / `warn` / `error` |

**Secrets management**: In production, secrets (`DB_PASSWORD`, `STORAGE_SECRET_KEY`, `API_KEY_HASH`) are injected via environment variables from the host or a secrets manager (e.g., GitHub Actions secrets, AWS SSM, `.env` file excluded from git). Never baked into the Docker image.

---

## 12. Authentication & Session Management

### 12.1 Architecture

```
┌──────────────┐     ┌──────────────────┐     ┌──────────────┐
│  Browser      │────▶│  Next.js          │────▶│  Supabase    │
│  (Dashboard)  │     │  Middleware        │     │  Auth        │
│               │◀────│  (session check)  │◀────│  (magic link)│
└──────────────┘     └──────────────────┘     └──────────────┘

┌──────────────┐     ┌──────────────────┐     ┌──────────────┐
│  CI / CLI     │────▶│  POST /api/ingest │────▶│  API Key     │
│  (non-browser)│     │  (bearer token)   │     │  validation  │
└──────────────┘     └──────────────────┘     └──────────────┘
```

Two auth paths:
- **Browser users**: Supabase Auth with magic link → session cookie → checked by Next.js middleware
- **CI/API clients**: Bearer token (`Authorization: Bearer <api-key>`) → validated server-side

### 12.2 Middleware (Route Protection)

All routes except `/login` and static assets require a valid session:

```typescript
// /src/middleware.ts
import { createMiddlewareClient } from '@supabase/auth-helpers-nextjs'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function middleware(req: NextRequest) {
  const res = NextResponse.next()
  const supabase = createMiddlewareClient({ req, res })
  const { data: { session } } = await supabase.auth.getSession()

  if (!session && req.nextUrl.pathname !== '/login') {
    return NextResponse.redirect(new URL('/login', req.url))
  }

  return res
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|login).*)']
}
```

### 12.3 API Route Protection

Every mutating API route (`POST`, `PUT`, `DELETE`) checks for a session:

```typescript
// In any dashboard API route
const supabase = createRouteHandlerClient({ cookies })
const { data: { session } } = await supabase.auth.getSession()
if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })
```

### 12.4 Ingestion API Key

The `POST /api/ingest` endpoint used by CI pipelines uses a separate API key (magic link auth is not suitable for non-interactive flows):

```typescript
// /src/lib/api/auth.ts
import { timingSafeEqual } from 'crypto'

const INGEST_API_KEY = process.env.INGEST_API_KEY

export function validateApiKey(req: Request): boolean {
  const authHeader = req.headers.get('authorization')
  if (!authHeader?.startsWith('Bearer ')) return false
  const key = authHeader.slice(7)
  if (!INGEST_API_KEY || key.length !== INGEST_API_KEY.length) return false
  return timingSafeEqual(Buffer.from(key), Buffer.from(INGEST_API_KEY))
}
```

Generate the key: `openssl rand -hex 32`. Store in `INGEST_API_KEY` environment variable. Rotate by updating the env var — no UI needed in v1.

### 12.5 Login Page

A single `/login` page with email input calling `supabase.auth.signInWithOtp()`. After clicking the magic link, redirect to `/dashboard`. ~40 lines of code using Supabase's helpers.

**Optional**: If the team shares a Google Workspace domain, enable Google OAuth in the Supabase dashboard. Same middleware applies — one additional sign-in button on the login page.

### 12.6 Session Configuration

| Setting | Value | Reason |
|---------|-------|--------|
| Cookie name | `sb-<project-ref>-auth-token` | Supabase default |
| `SameSite` | `Lax` | CSRF protection (see §15.2) |
| `Secure` | `true` (production) | HTTPS only |
| `HttpOnly` | `true` | Not accessible from JS |
| Session duration | 7 days (Supabase default) | Internal tool — long sessions reduce friction |

---

## 13. Frontend Architecture

### 13.1 State Management

No global client-side store (no Zustand, Redux, or MobX). The data is almost entirely server-derived. State is managed in three layers:

| State Category | What It Covers | Solution |
|----------------|---------------|----------|
| **URL / filter state** | Selected ventures, date range, run, compare mode, active tab, drill-down | **nuqs** (type-safe URL params for Next.js App Router) |
| **Server / async state** | All dashboard data from the database | **React Query (TanStack Query v5)** |
| **UI ephemeral state** | Modal open/closed, tooltip hover, accordion expanded | React `useState` local to component |
| **Form state** | Upload wizard steps, survey form fields | **React Hook Form** |

### 13.2 URL State (Filters)

The PRD requires "every filter combination produces a unique URL." The URL is the single source of truth for filter state using the `nuqs` library:

```typescript
// /src/hooks/use-dashboard-filters.ts
import { useQueryStates, parseAsString, parseAsBoolean, parseAsArrayOf } from 'nuqs'

export function useDashboardFilters() {
  return useQueryStates({
    ventures: parseAsArrayOf(parseAsString).withDefault([]),
    run: parseAsString.withDefault('latest'),
    range: parseAsString.withDefault('6m'),
    compare: parseAsBoolean.withDefault(false),
    tab: parseAsString.withDefault('maturity'),
    drill: parseAsString,
    repo: parseAsString,
    tags: parseAsArrayOf(parseAsString).withDefault([]),
  })
}
```

Every component that reads filters calls this hook. Every component that updates a filter calls the setter. The URL updates automatically. Browser back/forward works for free.

### 13.3 Data Fetching Patterns

**Pattern 1: Server Components for initial page loads**

Use Next.js App Router Server Components for above-the-fold data. No loading flash for the main content:

```typescript
// app/dashboard/page.tsx (Server Component)
export default async function LabsCommandCenter({ searchParams }) {
  const latestRun = await getLatestRun()
  const portfolioHealth = await getPortfolioHealth(latestRun.id)

  return <LabsCommandCenterClient
    initialData={{ portfolioHealth, latestRun }}
    searchParams={searchParams}
  />
}
```

**Pattern 2: React Query with `initialData` for client-side interactivity**

The Server Component passes `initialData` to React Query. The client renders immediately, then uses React Query for filter-driven re-fetches:

```typescript
// components/labs/labs-command-center-client.tsx (Client Component)
'use client'
export function LabsCommandCenterClient({ initialData, searchParams }) {
  const [filters] = useDashboardFilters()

  const { data: portfolioHealth } = useQuery({
    queryKey: ['portfolio-health', filters.run],
    queryFn: () => fetchPortfolioHealth(filters.run),
    initialData: filters.run === 'latest' ? initialData.portfolioHealth : undefined,
  })
  // ...
}
```

**Pattern 3: API routes as the data layer**

All data fetching goes through Next.js API routes (`/app/api/`), not directly to Supabase from the browser. Keeps Supabase credentials server-side and provides a clean boundary for validation, logging, and caching.

### 13.4 Folder Structure

Feature-based structure grouped by dashboard view:

```
/src
  /app
    /api
      /health/route.ts
      /ingest/route.ts
      /ventures/route.ts
      /runs/route.ts
      /portfolio/route.ts
      /venture/[slug]/route.ts
      /recommendations/route.ts
      /search/route.ts
    /dashboard
      /layout.tsx                # Sidebar + global filter bar (Server Component)
      /page.tsx                  # Labs Command Center (default route)
      /venture/[slug]/page.tsx   # Venture Command Center
      /compare/page.tsx
      /standards/page.tsx
      /tech-matrix/page.tsx
      /trends/page.tsx
      /activity/page.tsx
      /recommendations/page.tsx
      /search/page.tsx
      /upload/page.tsx
      /settings/page.tsx
    /login/page.tsx
  /components
    /ui                          # shadcn/ui primitives (auto-generated)
    /layout
      sidebar.tsx
      global-filter-bar.tsx
      breadcrumbs.tsx
    /labs
      portfolio-health-score.tsx
      venture-cards-grid.tsx
      what-changed-panel.tsx
      investment-prioritization-table.tsx
    /venture
      venture-header.tsx
      maturity-radar-chart.tsx
      scorecard-table.tsx
      tech-stack-diagram.tsx
      ai-stack-detail.tsx
      recommendations-list.tsx
    /upload
      upload-wizard.tsx
      validate-step.tsx
      ingest-progress.tsx
      survey-form.tsx
    /charts                      # Recharts thin wrappers — reusable across views
      sparkline.tsx
      radar-chart.tsx
      trend-line-chart.tsx
      stacked-bar-chart.tsx
      heat-map-cell.tsx
    /shared
      classification-badge.tsx
      delta-indicator.tsx
      score-gauge.tsx
      data-state.tsx             # Loading/empty/error/partial state wrapper
      error-boundary.tsx
      error-banner.tsx
      skeleton-loader.tsx
      empty-state.tsx
  /hooks
    use-dashboard-filters.ts     # URL state (nuqs)
    use-portfolio-health.ts      # React Query hooks grouped by domain
    use-venture-data.ts
    use-recommendations.ts
    use-tech-matrix.ts
  /lib
    /api
      portfolio.ts               # Typed fetch functions for each API route
      venture.ts
      ingestion.ts
      auth.ts                    # API key validation
    /db
      client.ts                  # Supabase client (server-side only)
      queries.ts                 # Parameterized SQL query functions
    /ingestion
      pipeline.ts                # The 5-step ingestion pipeline logic
      validator.ts               # JSON schema validation
      extractor.ts               # Technology extraction logic
      zip-handler.ts             # Secure ZIP extraction
    /transforms
      aggregation.ts             # Weighted average computation
      diff.ts                    # Technology diff, recommendation matching
    utils.ts
    constants.ts                 # Classification bands, color palette, metric labels
  /types
    schema.ts                    # TypeScript types for LOTL canonical schema
    api.ts                       # API request/response types
    filters.ts                   # Filter state types
```

### 13.5 Component Organization Rules

1. **Server Components by default.** Only add `'use client'` when a component needs `useState`, `useEffect`, event handlers, or browser APIs. Target ratio: ~70% Server / 30% Client.

2. **One chart type, one wrapper.** Thin Recharts wrappers in `/components/charts/` with typed props. Never use Recharts directly in feature components.

3. **Co-locate feature sub-components.** If `what-changed-panel.tsx` is complex, create `what-changed/index.tsx` + `what-changed/improvement-card.tsx`. Keep feature logic together.

4. **Typed API functions, not raw fetch.** Every API route gets a corresponding typed function in `/lib/api/`. React Query hooks call these functions, not `fetch` directly.

---

## 14. Caching Strategy

### 14.1 Two-Layer Cache Architecture

LOTL data changes once per month (during upload). The bottleneck is complex aggregation queries, not cache misses. Two cache layers are sufficient:

**Layer 1: React Query in-memory cache (client-side)**

Deduplicates requests across components. If the Labs CC and the sidebar both need ventures, only one request fires. Configure a shared `QueryClient`:

```typescript
// /src/lib/query-client.ts
import { QueryClient } from '@tanstack/react-query'

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000,    // 5 min default — LOTL data is stable
        gcTime: 30 * 60 * 1000,       // 30 min in memory
        retry: 2,
        refetchOnWindowFocus: false,   // not a real-time dashboard
      },
    },
  })
}
```

**Layer 2: Next.js `unstable_cache` for expensive server-side computations**

The "What Changed" diff and Investment Prioritization table are multi-join aggregations. Cache on the server with tag-based revalidation:

```typescript
// /src/lib/db/queries.ts
import { unstable_cache } from 'next/cache'

export const getWhatChangedDiff = unstable_cache(
  async (runId: string) => {
    return computeWhatChangedDiff(runId)
  },
  ['what-changed'],
  { revalidate: 3600, tags: ['what-changed'] }
)
```

### 14.2 Cache TTLs by Data Type

| Data Type | Change Frequency | Cache | TTL |
|-----------|-----------------|-------|-----|
| Portfolio health, venture cards | Monthly | React Query | `staleTime: 10 min` |
| Venture snapshots (scores, deltas) | Monthly | React Query | `staleTime: 10 min` |
| Technology inventory | Monthly | React Query | `staleTime: 30 min` |
| "What Changed" diff | Monthly, expensive | Next.js `unstable_cache` | 1 hour, revalidate on upload |
| Trend series (6-12 months) | Monthly | React Query | `staleTime: 30 min` |
| Recommendations | Anytime (manual status changes) | React Query | `staleTime: 2 min` |
| Settings (ventures, repos, targets) | Infrequent | React Query | `staleTime: 5 min` |
| Search results | Per keypress | React Query + debounce | `staleTime: 1 min` |

### 14.3 Cache Invalidation

After a successful upload, invalidate all affected caches:

```typescript
// After successful ingestion in the upload wizard
queryClient.invalidateQueries({ queryKey: ['portfolio-health'] })
queryClient.invalidateQueries({ queryKey: ['venture-snapshots'] })
queryClient.invalidateQueries({ queryKey: ['what-changed'] })
queryClient.invalidateQueries({ queryKey: ['recommendations'] })
queryClient.invalidateQueries({ queryKey: ['tech-matrix'] })

// Server-side cache
import { revalidateTag } from 'next/cache'
revalidateTag('what-changed')
revalidateTag('investment-prioritization')
```

### 14.4 Database Performance Additions

Beyond the indexes in §3.2, add for the most common query patterns:

```sql
-- Composite index for the most common filter pattern
CREATE INDEX idx_venture_snapshots_run_venture_score
  ON venture_snapshots(run_id, venture_id, score_total DESC);

-- Trigram index for fuzzy technology search (Global Search)
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_tech_inventory_name_trgm
  ON technology_inventory USING gin(technology_name gin_trgm_ops);
```

### 14.5 What Is Not Needed

- **Redis**: At 5-20 users with monthly data updates, React Query + Next.js cache cover all needs
- **CDN/edge caching**: API responses are user-context-dependent (filtered by venture); CDN caching would require complex cache keys
- **PostgreSQL materialized views**: The `venture_snapshots` table already serves as a manually-refreshed materialized view
- **HTTP Cache-Control headers on API routes**: React Query manages staleness more precisely

---

## 15. Error Handling

### 15.1 Frontend: Per-Panel Error Boundaries

Each major panel is wrapped in its own error boundary. If the radar chart fails, the scorecard table still works:

```typescript
// /src/components/shared/error-boundary.tsx
'use client'
import { Component, ReactNode } from 'react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
  componentName: string
}

interface State { hasError: boolean; error?: Error }

export class ComponentErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[${this.props.componentName}]`, error, info)
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? (
        <ErrorBanner
          message={`Failed to load ${this.props.componentName}`}
          onRetry={() => this.setState({ hasError: false })}
        />
      )
    }
    return this.props.children
  }
}
```

Usage — wrap each independent panel:

```tsx
<ComponentErrorBoundary componentName="Portfolio Health Score">
  <PortfolioHealthScore />
</ComponentErrorBoundary>

<ComponentErrorBoundary componentName="What Changed Panel">
  <WhatChangedPanel />
</ComponentErrorBoundary>
```

### 15.2 Shared Data State Wrapper

All data-driven components use a shared `<DataState>` component that implements the four UI states from §9 (loading, empty, error, partial):

```typescript
// /src/components/shared/data-state.tsx
export function DataState<T>({
  query, children, componentName, emptyMessage
}: {
  query: UseQueryResult<T>
  children: (data: T) => ReactNode
  componentName: string
  emptyMessage: string
}) {
  if (query.isLoading) return <SkeletonLoader />
  if (query.isError) return (
    <ErrorBanner
      message={`Failed to load ${componentName}`}
      detail={query.error.message}
      onRetry={query.refetch}
    />
  )
  if (!query.data || isEmpty(query.data)) return <EmptyState message={emptyMessage} />
  return <>{children(query.data)}</>
}
```

### 15.3 API Error Handling

All API routes return a consistent error envelope:

```typescript
// /src/lib/api/errors.ts
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown
  ) {
    super(message)
  }
}

// Consistent error handler for all API routes
export function handleRouteError(error: unknown) {
  if (error instanceof ApiError) {
    return Response.json(
      { error: error.message, code: error.code, details: error.details },
      { status: error.status }
    )
  }
  console.error('Unhandled API error:', error)
  return Response.json(
    { error: 'An unexpected error occurred', code: 'INTERNAL_ERROR' },
    { status: 500 }
  )
}
```

Every API route wraps its handler in `try/catch` calling `handleRouteError`. No route swallows errors silently.

### 15.4 Ingestion Pipeline: Transactional Guarantees

This is the most critical error surface. A partially-written ingestion can corrupt trend data or create orphaned records.

**Transactional design**:

```typescript
// /src/lib/ingestion/pipeline.ts
export async function runIngestionPipeline(
  files: ParsedFile[],
  ventureSlug: string,
  uploadId: string
): Promise<IngestionResult> {

  // Step 1: Create analysis_run OUTSIDE the repo transaction
  const run = await createAnalysisRun(manifest)

  const results: RepoResult[] = []

  // Step 2: Each repo is its own transaction — partial success is valid
  for (const file of files) {
    try {
      const result = await db.transaction(async (tx) => {
        const repo = await upsertRepo(tx, file.repoUrl, ventureSlug)
        const snapshot = await insertRepoSnapshot(tx, run.id, repo.id, file.data)
        await insertSubScores(tx, snapshot.id, file.data.maturity_scores)
        await extractTechnologies(tx, snapshot.id, file.data)
        return { repo, snapshot, status: 'success' as const }
      })
      results.push({ ...result, repoName: file.repoName })
    } catch (error) {
      results.push({
        repoName: file.repoName,
        status: 'failed' as const,
        error: error.message
      })
    }
  }

  const successfulRepos = results.filter(r => r.status === 'success')

  if (successfulRepos.length === 0) {
    await deleteAnalysisRun(run.id)
    throw new ApiError(422, 'ALL_REPOS_FAILED',
      'All files failed validation', results)
  }

  // Step 3: Aggregates + recommendations in one transaction
  await db.transaction(async (tx) => {
    await computeVentureAggregates(tx, run.id, ventureSlug, successfulRepos)
    await processRecommendationLifecycle(tx, run.id, successfulRepos)
    await updateUploadStatus(tx, uploadId, run.id, 'complete')
  })

  return {
    status: successfulRepos.length === files.length ? 'complete' : 'partial',
    runId: run.id,
    reposIngested: successfulRepos.length,
    reposFailed: results.filter(r => r.status === 'failed').length,
    errors: results.filter(r => r.status === 'failed'),
  }
}
```

**Key rules**:
1. Each repo is its own DB transaction — one bad repo cannot corrupt another
2. If all repos fail → delete the `analysis_run` row, return 422
3. If some succeed → compute aggregates from successful repos only, return 207
4. The `uploads` row always reaches a terminal state (`complete`, `partial`, `failed`) — never stuck in `pending`
5. Idempotency via `UNIQUE(run_id, repo_id)` constraint; `?replace=true` triggers `ON CONFLICT DO UPDATE`

### 15.5 User-Facing Error Recovery

| Scenario | Behavior |
|----------|----------|
| **Upload: some repos failed** | Step 3 shows green checkmarks for success, red X with expandable error for failures. "Retry failed repos" button re-submits only failed files |
| **Dashboard: component failed to load** | `ErrorBanner` with "Retry" button calling `query.refetch()` + expandable "View Error Details" |
| **Dashboard: API unreachable** | React Query retries 2x automatically. After 2 failures, shows error banner with manual retry |
| **Ingestion: aggregate computation failed** | Repo data is committed (individual transactions). Venture-level aggregates show stale data with banner: "Aggregation pending — re-upload to retry" |

---

## 16. Security

### 16.1 Threat Model

This is an internal tool for engineering leadership (5-20 users), not a public SaaS. The primary threat is **accidental data corruption**, not malicious external attack. Security is designed around that threat model.

### 16.2 CORS

Same-origin requests from the dashboard UI to `/api/*` do not trigger CORS (Next.js colocates frontend and backend). Only the `POST /api/ingest` endpoint needs CORS for CI pipelines:

```typescript
// /src/app/api/ingest/route.ts
const ALLOWED_ORIGINS = process.env.ALLOWED_INGEST_ORIGINS?.split(',') ?? []

export async function OPTIONS(req: Request) {
  const origin = req.headers.get('origin') ?? ''
  if (ALLOWED_ORIGINS.includes(origin) || ALLOWED_ORIGINS.includes('*')) {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      }
    })
  }
  return new Response('Forbidden', { status: 403 })
}
```

### 16.3 CSRF

Supabase Auth session cookies use `SameSite=Lax` by default — sufficient CSRF protection. No manual CSRF tokens needed. The `POST /api/ingest` endpoint uses bearer token auth (not cookies), which is inherently not CSRF-vulnerable.

### 16.4 File Upload Security

ZIP files are the primary attack surface. Defend against path traversal, zip bombs, and malicious content:

```typescript
// /src/lib/ingestion/zip-handler.ts
import AdmZip from 'adm-zip'
import path from 'path'

const MAX_EXTRACTED_SIZE = 200 * 1024 * 1024  // 200 MB
const MAX_FILE_COUNT = 500
const ALLOWED_EXTENSIONS = new Set(['.json', '.md', '.txt'])

export function extractAndValidateZip(buffer: Buffer): ExtractedFiles {
  const zip = new AdmZip(buffer)
  const entries = zip.getEntries()

  if (entries.length > MAX_FILE_COUNT) {
    throw new ApiError(400, 'ZIP_TOO_MANY_FILES',
      `ZIP contains ${entries.length} files, max is ${MAX_FILE_COUNT}`)
  }

  let totalSize = 0
  const files: ExtractedFile[] = []

  for (const entry of entries) {
    if (entry.isDirectory) continue

    // Path traversal prevention
    const normalized = path.normalize(entry.entryName)
    if (normalized.startsWith('..') || path.isAbsolute(normalized)) {
      throw new ApiError(400, 'INVALID_ZIP_PATH',
        `ZIP entry has invalid path: ${entry.entryName}`)
    }

    // Extension whitelist
    const ext = path.extname(entry.entryName).toLowerCase()
    if (!ALLOWED_EXTENSIONS.has(ext)) continue

    // Zip bomb prevention
    totalSize += entry.header.size
    if (totalSize > MAX_EXTRACTED_SIZE) {
      throw new ApiError(400, 'ZIP_TOO_LARGE',
        `Extracted size exceeds ${MAX_EXTRACTED_SIZE / 1024 / 1024} MB`)
    }

    // Only extract data.json files matching expected path pattern
    if (entry.entryName.match(/^.*\/analysis\/[^/]+\/data\.json$/)) {
      files.push({ path: normalized, content: entry.getData() })
    }
  }

  return { files, manifest: extractManifest(zip) }
}
```

**Rules**:
- File size limit enforced at the API boundary **before** extraction (50 MB max upload, see §7)
- Extract to memory only — never to the filesystem
- Whitelist file extensions — skip `.exe`, `.sh`, `.DS_Store`, etc.
- Validate JSON with size limit (10 MB per `data.json`)

### 16.5 Input Sanitization

| Input | Validation |
|-------|-----------|
| Venture name / slug | Regex: `[a-z0-9-]+`, max 100 chars |
| External ticket URLs | Validate as URL before storing |
| Annotation text | Store as-is, truncate at 5000 chars |
| Survey text fields | Store as-is in JSONB, truncate at 2000 chars per field |
| SQL queries | Always parameterized (Supabase JS client default) |
| Display output | React JSX escaping (default) — no raw HTML rendering |

### 16.6 Encryption

| Layer | Approach |
|-------|----------|
| **At rest** | Supabase encrypts by default (AES-256) — no action needed |
| **In transit** | Vercel enforces HTTPS — no action needed |
| **JSONB content** | Engineering metrics, not PII or secrets — no column-level encryption needed |
| **API key** | Stored in environment variable (encrypted at rest by Vercel), never in code |
| **Database URL** | In `DATABASE_URL` env var — never committed to git |

### 16.7 Security Headers

Added once in `next.config.js`:

```javascript
// next.config.js
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Content-Security-Policy',
    value: "default-src 'self'; script-src 'self' 'unsafe-inline'; " +
           "style-src 'self' 'unsafe-inline'; img-src 'self' data:; " +
           "connect-src 'self' https://*.supabase.co"
  },
]

module.exports = {
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }]
  },
}
```

---

## Appendix A: Schema Field Coverage

Every field in the LOTL canonical schema (defined in `lay-of-the-land.md`, Phase 4) must be accessible in the dashboard. This table maps each schema section to its primary visualization location:

| Schema Section | Fields | Primary View | Secondary View | Drill-Down Available |
|----------------|--------|--------------|----------------|---------------------|
| `metadata` | repo_url, repo_name, analyzed_at, commit_sha, tool_version | Venture CC header | - | No (static display) |
| `developer_tools.development_environment` | languages, package_managers, formatting_linting, backend_frameworks, orm_data_access | Venture CC → Tech Stack | Tech Matrix | Yes → version details |
| `developer_tools.code_quality_testing` | test_frameworks, coverage_tools, static_analysis | Venture CC → Tech Stack | Tech Matrix | Yes → version details |
| `developer_tools.source_control` | platform, repo_strategy, branching_strategy, pr_policies | Venture CC → Tech Stack | - | Yes → full text |
| `developer_tools.cicd_deployment` | cicd_tools, feature_flags, ab_testing | Venture CC → Tech Stack | Tech Matrix | Yes → workflow details |
| `developer_tools.infrastructure_platform` | cloud_providers, containerization, container_orchestration, serverless, iac_tools, config_management, environments | Venture CC → Tech Stack | Tech Matrix | Yes → per-service detail |
| `developer_tools.observability_reliability` | logging, metrics_monitoring, error_tracking, tracing_apm | Venture CC → Tech Stack + Code Health | Tech Matrix, Standards | Yes → tool versions |
| `developer_tools.data_messaging` | etl_elt, data_orchestration, message_queues, task_queues, job_schedulers, cron_schedulers, background_workers | Venture CC → Tech Stack | Tech Matrix | Yes |
| `developer_tools.databases_storage` | primary_databases, document_nosql, cache_layers, object_storage, search_engines | Venture CC → Tech Stack | Tech Matrix | Yes → versions |
| `developer_tools.frontend_stack` | framework, meta_framework, styling, state_management, build_tooling, realtime_websocket | Venture CC → Tech Stack | Tech Matrix | Yes |
| `developer_tools.api_design` | api_style, api_documentation, api_versioning | Venture CC → Tech Stack | Tech Matrix | Yes |
| `developer_tools.authentication_identity` | auth_provider, token_strategy, sso_social_login | Venture CC → Tech Stack | Tech Matrix | Yes |
| `developer_tools.external_integrations` | payment, email_messaging, notification_services, analytics, third_party_apis | Venture CC → Tech Stack | - | Yes |
| `developer_tools.security_posture` | dependency_scanning, secrets_management, security_ci_checks, security_headers, input_validation | Venture CC → Code Health (Security section) | Standards Compliance | Yes → tool details |
| `ai_capabilities.ai_development_stack` | llm_orchestration, llm_models, prompt_management, vector_databases, agent_frameworks, state_machines, mcp_tools, agent_architecture_type | Venture CC → Tech Stack (AI Detail Panel) | Tech Matrix | Yes → model IDs, config |
| `ai_capabilities.memory_architecture` | short_term, long_term, session_based, project_based, knowledge_graphs | Venture CC → Tech Stack (AI Detail Panel) | - | Yes → full descriptions |
| `ai_capabilities.ai_observability` | tracing_tools, evaluation_frameworks, prompt_testing, cost_tracking | Venture CC → Tech Stack (AI Detail Panel) | Tech Matrix, Standards | Yes → tool versions |
| `specs_documentation.specification_presence` | spec_directories, product_requirements, architecture_docs | Venture CC → Specs tab | Standards Compliance | Yes → directory listings |
| `specs_documentation.specs_driven_development` | specs_first_workflow, spec_driven_pr_patterns | Venture CC → Specs tab | - | Yes → evidence text |
| `specs_documentation.process_quality_metrics` | hotfix_rate, rollback_rate, pr_cycle_time, documentation_coverage | Venture CC → Specs tab | Trends, Standards | Yes → raw values |
| `architecture.architecture_pattern` | style, layers, service_boundaries | Venture CC → Code Health | - | Yes → full lists |
| `architecture.scalability_patterns` | caching_strategy, connection_pooling, cdn_usage, rate_limiting, distributed_locking | Venture CC → Code Health | Standards Compliance | Yes → tool details |
| `code_health` | lines_of_code, language_bytes, source_file_count, dependency_count, open_vulnerability_alerts, largest_files | Venture CC → Code Health | Trends (LOC, deps, vulns) | Yes → per-language breakdown |
| `contributor_metrics` | active_contributors_90d, total_commits, commit_velocity_per_month, bus_factor, top_contributors, pr_merge_frequency, pr_cycle_time, avg_reviews_per_pr | Venture CC → Activity tab | Activity (Labs-wide) | Yes → contributor list |
| `ci_health` | workflows, runs_last_30d, success_rate_percent | Venture CC → Activity tab | Activity (Labs-wide) | Yes → workflow list |
| `repo_metadata` | description, stars, forks, size_kb, topics, visibility, license, open_issues, created_at, updated_at, archived | Venture CC → header/sidebar | - | No (static display) |
| `release_metrics` | total_releases, releases_last_90d, latest_release, versioning_scheme, has_changelogs | Venture CC → Activity tab | Trends | Yes |
| `delivery_speed_metrics` | pr_lead_time (median/P90), pr_cycle_time (median/P90), coding_time (median/P90), review_iterations, first_pass_approval_pct, deployment_frequency, time_between_deployments, pr_throughput, pr_size_distribution, deployment_failure_pct | Venture CC → Delivery Speed tab | Activity (Labs-wide) → Speed Dashboard, Trends, Comparison | Yes → per-engineer normalization, rolling 3-month trend |
| `maturity_scores` | 5 dimensions × 4 sub-dimensions = 20 sub-scores + total + classification | All views (primary metric) | Standards, Comparison, Trends | Yes → evidence per sub-dimension |
| `recommendations` | high_priority[], medium_priority[], low_priority[] — each: category, finding, recommendation, impact | Venture CC → Recs tab | Recs Tracker (Labs-wide) | Yes → affected repos, evidence |

## Appendix B: Target Standards (Initial Seed)

Targets derived from `PRESENTATION_STRUCTURE.md` quarterly goals and the cross-repo synthesizer target column:

### Maturity Targets

| Metric | Target | Severity |
|--------|--------|----------|
| `maturity_scores.total_score` | >= 80 | critical |
| `maturity_scores.development_code_quality.subtotal` | >= 16 | warning |
| `maturity_scores.infrastructure_operations.subtotal` | >= 16 | warning |
| `maturity_scores.ai_ml_engineering.subtotal` | >= 16 | warning |
| `maturity_scores.specs_documentation.subtotal` | >= 16 | warning |
| `maturity_scores.architecture_design.subtotal` | >= 16 | warning |
| Classification | AI-First | critical |

### Process Targets

| Metric | Target | Severity |
|--------|--------|----------|
| `specs_documentation.process_quality_metrics.hotfix_rate` | < 2% | warning |
| `specs_documentation.process_quality_metrics.rollback_rate` | < 1% | warning |
| `contributor_metrics.bus_factor` | >= 2 | critical |
| `ci_health.success_rate_percent` | >= 95% | warning |
| `contributor_metrics.pr_cycle_time_hours_median` | <= 24 | info |
| `contributor_metrics.avg_reviews_per_pr` | >= 1 | warning |

### Delivery Speed Targets (SpeedMatrix)

| Metric | Target | Severity |
|--------|--------|----------|
| `delivery_speed_metrics.pr_lead_time_median_hrs` | <= 48 | warning |
| `delivery_speed_metrics.pr_cycle_time_median_hrs` | <= 24 | warning |
| `delivery_speed_metrics.coding_time_median_hrs` | <= 24 | info |
| `delivery_speed_metrics.review_iterations_avg` | <= 2 | info |
| `delivery_speed_metrics.first_pass_approval_pct` | >= 50% | warning |
| `delivery_speed_metrics.deployment_frequency` | >= 10/month | warning |
| `delivery_speed_metrics.pr_size_pct_xl` | < 10% | warning |
| `delivery_speed_metrics.deployment_failure_pct` | < 10% | critical |
| `delivery_speed_metrics.pr_throughput_per_engineer` | >= 4/month | info |

### Technology Targets

| Metric | Target | Severity |
|--------|--------|----------|
| `developer_tools.databases_storage.primary_databases` | contains "PostgreSQL" | warning |
| `developer_tools.infrastructure_platform.cloud_providers` | contains "AWS" | warning |
| `developer_tools.cicd_deployment.cicd_tools` | contains "GitHub Actions" | info |
| `developer_tools.observability_reliability.error_tracking` | not empty | critical |
| `developer_tools.observability_reliability.tracing_apm` | not empty | warning |
| `ai_capabilities.ai_observability.tracing_tools` | not empty | critical |
| `ai_capabilities.ai_observability.evaluation_frameworks` | not empty | warning |
| `developer_tools.security_posture.dependency_scanning` | not empty | critical |
| `developer_tools.security_posture.secrets_management` | not empty | critical |
| `developer_tools.infrastructure_platform.iac_tools` | not empty | warning |

### Portfolio-Wide Targets

| Metric | Target | Severity |
|--------|--------|----------|
| Stack standardization | >= 90% | warning |
| AI observability coverage (% of ventures) | 100% | critical |
| Zero-test ventures | 0 | critical |
| All ventures classified AI-Enabled or higher | 100% | warning |
| Portfolio average maturity score | >= 80 | warning |
| All ventures have error tracking | 100% | critical |
| All ventures have secrets management | 100% | critical |

**Quarterly milestones** (from PRESENTATION_STRUCTURE.md):
- **Q1 2026**: Baseline established — all ventures onboarded, first run ingested
- **Q2 2026**: Portfolio avg >= 60, all ventures AI-Assisted or higher
- **Q3 2026**: Portfolio avg >= 70, 80% standardization, AI observability in 80% of ventures
- **Q4 2026**: Portfolio avg >= 80, 90% standardization, 100% AI observability, all AI-First

## Appendix C: Wireframe Descriptions

### Labs Command Center Layout

```
┌─────────────────────────────────────────────────────────┐
│ Portfolio Health: 72/100 ▲+3    │ ○○○○ Classification    │
│ 5 ventures, 12 repos            │     Donut Chart        │
│ ▁▂▃▄▅▆▇ (6-month sparkline)    │                        │
├─────────────────────────────────┴────────────────────────┤
│                                                          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐│
│  │ Vettio   │  │ Wellows  │  │ Disrupt  │  │ Venture4 ││
│  │ 66/100   │  │ 78/100   │  │ 55/100   │  │ 82/100   ││
│  │ AI-Enbl  │  │ AI-Enbl  │  │ AI-Asst  │  │ AI-First ││
│  │ ▲+4      │  │ ▲+2      │  │ ▼-3      │  │ ▲+1      ││
│  │ ▁▂▃▄▅▆   │  │ ▁▂▃▅▆▇   │  │ ▃▃▄▃▂▂   │  │ ▅▅▆▆▇▇   ││
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘│
│                                                          │
├──────────────────────────────┬───────────────────────────┤
│ What Changed This Month      │ Top Risks                 │
│ ✓ Vettio improved +4         │ ⚠ Disrupt: score < 50    │
│ ✓ 3 recs resolved            │ ⚠ 2 ventures: bus=1      │
│ ✗ Disrupt declined -3        │ ⚠ 4 sub-dims at 0-1      │
│ + Wellows adopted LangSmith  │ ⚠ 5 high-priority recs   │
├──────────────────────────────┴───────────────────────────┤
│ Weakest Dimension (Portfolio)                            │
│ ████████████████░░░░ Architecture & Design (avg 11/20)   │
│ █████████████████░░░ Specs & Documentation (avg 13/20)   │
│ ██████████████████░░ Infrastructure (avg 14/20)          │
│ ███████████████████░ AI/ML Engineering (avg 15/20)       │
│ ████████████████████ Dev & Code Quality (avg 16/20)      │
└──────────────────────────────────────────────────────────┘
```

### Venture Command Center Layout

```
┌─────────────────────────────────────────────────────────┐
│ ← Labs  │  VETTIO                         66/100 ▲+4    │
│          │  AI recruiting platform         AI-Enabled    │
│          │  [ai-product] [fintech]         ▁▂▃▄▅▆       │
│          │  Bus: 3  Contributors: 8  CI: 92%  Recs: 5   │
├──────────┴──────────────────────────────────────────────┤
│ [Maturity] [Tech Stack] [Code Health] [Activity]        │
│ [Specs & Docs] [Repos] [Recommendations] [Survey]      │
├─────────────────────────────────────────────────────────┤
│                                                          │
│   ╭─────────────────╮     Scorecard                     │
│   │   Radar Chart    │     ┌────┬───┬───┬───┬───┐      │
│   │   ╱  Dev  ╲      │     │Dim │Cur│Prv│Δ  │Tgt│      │
│   │  Arch    Infra   │     ├────┼───┼───┼───┼───┤      │
│   │   ╲  AI   ╱      │     │Test│ 3 │ 2 │+1 │ 5 │      │
│   │    ╲Spec╱        │     │CICD│ 4 │ 4 │ 0 │ 5 │      │
│   │ ── current       │     │... │   │   │   │   │      │
│   │ -- previous      │     └────┴───┴───┴───┴───┘      │
│   │ ·· target        │                                   │
│   ╰─────────────────╯     Dimension Trends               │
│                            ▁▂▃▄▅ Dev  ▁▂▂▃▃ Infra       │
│                            ▁▂▃▃▄ AI   ▁▂▃▃▄ Spec        │
│                            ▁▁▂▂▃ Arch                    │
└─────────────────────────────────────────────────────────┘
```
