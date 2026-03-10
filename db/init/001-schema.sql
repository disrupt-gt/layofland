-- ============================================================
-- LOTL Speed Dashboard v2 — Database Schema
-- 8 tables for delivery speed metrics
-- ============================================================

-- 1. VENTURES
CREATE TABLE ventures (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL UNIQUE,
  slug        TEXT NOT NULL UNIQUE,
  github_org  TEXT NOT NULL,
  api_key     TEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. REPOS
CREATE TABLE repos (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venture_id    UUID NOT NULL REFERENCES ventures(id) ON DELETE CASCADE,
  repo_url      TEXT NOT NULL UNIQUE,
  repo_name     TEXT NOT NULL,
  github_owner  TEXT NOT NULL,
  github_repo   TEXT NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(github_owner, github_repo)
);

-- 3. ENGINEERS
CREATE TABLE engineers (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  github_username     TEXT NOT NULL UNIQUE,
  display_name        TEXT,
  avatar_url          TEXT,
  primary_venture_id  UUID REFERENCES ventures(id) ON DELETE SET NULL,
  is_excluded         BOOLEAN NOT NULL DEFAULT false,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. SYNC_RUNS
CREATE TABLE sync_runs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venture_id    UUID NOT NULL REFERENCES ventures(id) ON DELETE CASCADE,
  triggered_by  TEXT,
  status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','running','completed','failed')),
  started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at  TIMESTAMPTZ,
  error_message TEXT,
  pr_count      INT DEFAULT 0,
  deploy_count  INT DEFAULT 0
);

-- 5. PR_METRICS (raw per-PR data)
CREATE TABLE pr_metrics (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  repo_id                  UUID NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  sync_run_id              UUID NOT NULL REFERENCES sync_runs(id) ON DELETE CASCADE,
  github_pr_number         INT NOT NULL,
  author_github_username   TEXT NOT NULL,
  first_commit_at          TIMESTAMPTZ,
  pr_created_at            TIMESTAMPTZ NOT NULL,
  pr_merged_at             TIMESTAMPTZ,
  coding_time_hrs          NUMERIC(10,2),
  cycle_time_hrs           NUMERIC(10,2),
  lead_time_hrs            NUMERIC(10,2),
  additions                INT DEFAULT 0,
  deletions                INT DEFAULT 0,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(repo_id, github_pr_number)
);

-- 6. DEPLOYMENTS
CREATE TABLE deployments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  repo_id       UUID NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  sync_run_id   UUID NOT NULL REFERENCES sync_runs(id) ON DELETE CASCADE,
  deployed_at   TIMESTAMPTZ NOT NULL,
  release_tag   TEXT,
  deploy_type   TEXT NOT NULL DEFAULT 'release'
                  CHECK (deploy_type IN ('release','deployment','tag')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. MONTHLY_ENGINEER_SCORES (aggregated)
CREATE TABLE monthly_engineer_scores (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  engineer_id           UUID NOT NULL REFERENCES engineers(id) ON DELETE CASCADE,
  venture_id            UUID NOT NULL REFERENCES ventures(id) ON DELETE CASCADE,
  scoring_month         DATE NOT NULL,
  avg_coding_time_hrs   NUMERIC(10,2),
  avg_cycle_time_hrs    NUMERIC(10,2),
  avg_lead_time_hrs     NUMERIC(10,2),
  pr_throughput         INT NOT NULL DEFAULT 0,
  deployment_count      INT NOT NULL DEFAULT 0,
  composite_score       NUMERIC(10,2),
  rank                  INT,
  prev_rank             INT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(engineer_id, venture_id, scoring_month)
);

-- 8. MONTHLY_VENTURE_SCORES (aggregated)
CREATE TABLE monthly_venture_scores (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venture_id            UUID NOT NULL REFERENCES ventures(id) ON DELETE CASCADE,
  scoring_month         DATE NOT NULL,
  avg_coding_time_hrs   NUMERIC(10,2),
  avg_cycle_time_hrs    NUMERIC(10,2),
  avg_lead_time_hrs     NUMERIC(10,2),
  pr_throughput         INT NOT NULL DEFAULT 0,
  deployment_count      INT NOT NULL DEFAULT 0,
  engineer_count        INT NOT NULL DEFAULT 0,
  repo_count            INT NOT NULL DEFAULT 0,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(venture_id, scoring_month)
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX idx_repos_venture ON repos(venture_id);
CREATE INDEX idx_engineers_venture ON engineers(primary_venture_id);
CREATE INDEX idx_sync_runs_venture ON sync_runs(venture_id);
CREATE INDEX idx_pr_metrics_repo ON pr_metrics(repo_id);
CREATE INDEX idx_pr_metrics_author ON pr_metrics(author_github_username);
CREATE INDEX idx_pr_metrics_merged ON pr_metrics(pr_merged_at);
CREATE INDEX idx_pr_metrics_sync_run ON pr_metrics(sync_run_id);
CREATE INDEX idx_deployments_repo ON deployments(repo_id);
CREATE INDEX idx_deployments_date ON deployments(deployed_at);
CREATE INDEX idx_deployments_sync_run ON deployments(sync_run_id);
CREATE INDEX idx_monthly_engineer_scores_venture_month ON monthly_engineer_scores(venture_id, scoring_month);
CREATE INDEX idx_monthly_venture_scores_month ON monthly_venture_scores(scoring_month);
