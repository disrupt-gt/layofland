# Individual Leaderboard — Design Document

**Date**: 2026-03-05
**Status**: Approved
**Companion**: [PRD.md](../../PRD.md), [DESIGN.md](../../DESIGN.md), [SpeedMatrix.md](../../SpeedMatrix.md)

---

## 1. Overview

Add a gamified individual leaderboard (View 12) to the LOTL Dashboard. Engineers across all Disrupt Labs ventures are scored monthly on Speed, Quality, and Collaboration using SpeedMatrix and GitHub metrics. Scores reset monthly. Badges reward milestones. All data is fully transparent to all users.

This is a new view alongside the existing 11 dashboard views. It does not replace or modify the existing venture maturity scoring system.

---

## 2. Decisions Log

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Scope | Individual leaderboard only | Venture leaderboard backlogged |
| Dimensions | 3: Speed, Quality, Collaboration | Lean, balanced, each has 4 metrics |
| Composite | Equal weight (~33% each) | Configurable weights backlogged |
| Scoring model | Absolute scores with thresholds | Everyone can theoretically hit 100 |
| Cadence | Monthly reset | Aligned with LOTL monthly runs |
| People pool | Auto-detected from GitHub + admin curation | Excludes bots, departed, contractors |
| AI tracking | Commit marker convention | Badge-based, not a scored dimension |
| Gamification | Badges/achievements | Unlocked on milestones |
| Visibility | Fully transparent | Everyone sees everyone's scores |
| Placement | Dedicated View 12 in sidebar | Clean separation from analytical views |

---

## 3. Scoring Dimensions

### 3.1 Speed (33%)

How fast you deliver.

| Metric | Source | Direction | Threshold Example |
|--------|--------|-----------|-------------------|
| PR Lead Time (Median) | SpeedMatrix #1 | Lower is better | <= 24h = 100, <= 48h = 75, <= 72h = 50, > 72h = 25 |
| Coding Time (Median) | SpeedMatrix #3 | Lower is better | <= 8h = 100, <= 16h = 75, <= 24h = 50, > 24h = 25 |
| PR Throughput | SpeedMatrix #8 | Higher is better | >= 12/mo = 100, >= 8 = 75, >= 4 = 50, < 4 = 25 |
| Deployment Frequency (per-engineer) | SpeedMatrix #6 | Higher is better | >= 8/mo = 100, >= 4 = 75, >= 2 = 50, < 2 = 25 |

**Speed Score** = average of 4 metric scores (each 0-100).

### 3.2 Quality (33%)

How clean your work is.

| Metric | Source | Direction | Threshold Example |
|--------|--------|-----------|-------------------|
| First Pass Approval Rate | SpeedMatrix #5 | Higher is better | >= 80% = 100, >= 60% = 75, >= 40% = 50, < 40% = 25 |
| Review Iterations (Avg) | SpeedMatrix #4 | Lower is better | <= 1.5 = 100, <= 2.0 = 75, <= 3.0 = 50, > 3.0 = 25 |
| PR Size Distribution (% Small) | SpeedMatrix #9 | Higher is better | >= 70% = 100, >= 50% = 75, >= 30% = 50, < 30% = 25 |
| Deployment Failure Rate | SpeedMatrix #10 | Lower is better | 0% = 100, <= 5% = 75, <= 15% = 50, > 15% = 25 |

**Quality Score** = average of 4 metric scores (each 0-100).

### 3.3 Collaboration (33%)

How much you multiply your team.

| Metric | Source | Direction | Threshold Example |
|--------|--------|-----------|-------------------|
| PR Reviews Given | GitHub API | Higher is better | >= 15/mo = 100, >= 10 = 75, >= 5 = 50, < 5 = 25 |
| PR Cycle Time (as reviewer) | SpeedMatrix #2 | Lower is better | <= 4h = 100, <= 8h = 75, <= 24h = 50, > 24h = 25 |
| Cross-repo PRs | GitHub API | Higher is better | >= 4/mo = 100, >= 2 = 75, >= 1 = 50, 0 = 25 |
| Time Between Deployments | SpeedMatrix #7 | Lower is better | <= 24h = 100, <= 48h = 75, <= 96h = 50, > 96h = 25 |

**Collaboration Score** = average of 4 metric scores (each 0-100).

### 3.4 Composite Score

**Composite = (Speed + Quality + Collaboration) / 3**

Rounded to nearest integer. Range: 0-100.

### 3.5 Threshold Calibration

The threshold examples above are starting points. After the first 2-3 months of data, review the distribution and adjust thresholds so that:
- Top 10% of engineers score 90+
- Median engineer scores ~60-70
- No one is permanently stuck at 25

---

## 4. People Pool

### 4.1 Auto-Detection

Anyone who appears in commit or PR history across LOTL-tracked repos within the scoring month is automatically detected. Data source: GitHub API (same as the existing metrics-analyzer agent).

Extracted per person:
- GitHub username
- Display name
- Email (from commits)
- Repos contributed to
- Venture association (from repo-venture mapping)

### 4.2 Admin Curation

Settings > Leaderboard (new tab) allows admins to:
- **Exclude** people: bots (dependabot, renovate), departed engineers, external contractors
- **Tag** people: primary venture, role, seniority (for future filtering)
- **Override venture**: when someone contributes to multiple ventures, set their primary

Excluded people do not appear on the leaderboard. Their activity still counts in venture-level metrics.

---

## 5. Badges & Achievements

Badges are earned when specific conditions are met within a scoring month. They persist in history (viewable on the Badges tab) even after monthly score reset.

### 5.1 Dimension Badges

| Badge | Condition |
|-------|-----------|
| Speed Demon | Speed score >= 90 in a month |
| Quality First | Quality score >= 90 in a month |
| Team Player | Collaboration score >= 90 in a month |
| Triple Threat | All 3 dimension scores >= 80 in a month |

### 5.2 Metric Badges

| Badge | Condition |
|-------|-----------|
| Shipping Machine | >= 15 PRs merged in a month |
| Small PR Champion | >= 80% small PRs in a month |
| Review Champion | >= 20 PR reviews given in a month |
| Zero Defect | 0% deployment failure rate with >= 4 deployments |
| First Try | >= 90% first pass approval rate with >= 5 PRs |

### 5.3 AI Adoption Badges

| Badge | Condition |
|-------|-----------|
| AI Pioneer | >= 50% of commits have AI marker in a month |
| AI Native | >= 80% of commits have AI marker in a month |

### 5.4 Streak Badges

| Badge | Condition |
|-------|-----------|
| On Fire (3) | Composite >= 80 for 3 consecutive months |
| Unstoppable (6) | Composite >= 80 for 6 consecutive months |
| Most Improved | Largest positive composite delta vs previous month |

---

## 6. AI Commit Marker Convention

To track AI-assisted development, engineers add a marker to commit messages:

**Format**: `[ai]` tag in the commit message, or a `Co-authored-by: AI` git trailer.

Examples:
```
[ai] Add user authentication middleware
```
```
Refactor payment processing pipeline

Co-authored-by: AI
```

The metrics-analyzer detects these markers per author and calculates:
- `ai_commit_pct`: % of commits with AI marker (per person, per month)

This powers the AI Pioneer and AI Native badges. It is not included in the scored dimensions.

---

## 7. View 12: Leaderboard — UI Specification

### 7.1 Sidebar Placement

New sidebar entry between "Labs Command Center" (View 1) and "Venture CC" (View 2). Label: "Leaderboard".

### 7.2 Tabs

| Tab | Content |
|-----|---------|
| **Individual Leaderboard** | Default tab. Podium (top 3) + full ranking table |
| **Badges & Achievements** | Gallery of all badges, who earned them, rarity % |

### 7.3 Individual Leaderboard Tab

**Header**: "Individual Leaderboard" + period badge ("February 2026 - Resets in N days")

**Summary Cards Row**:
- Total Engineers (across N ventures)
- Avg Composite Score (with MoM delta)
- Badges Earned This Month (count + unique)
- Perfect Scores (count of 100s in any dimension)

**Dimension Filter Pills**: Composite (default), Speed, Quality, Collaboration. Selecting a dimension re-sorts the table by that dimension's score.

**Podium**: Top 3 engineers displayed as cards with:
- Avatar (initials), name, venture
- Composite score (large)
- 3 dimension mini-scores
- Badge icons earned this month

**Ranking Table**: Full list of all engineers, columns:
- Rank (#)
- Engineer (avatar + name + venture)
- Composite score (with bar visualization)
- Speed score
- Quality score
- Collaboration score
- Badges (icon row)
- Trend (delta vs previous month: +N or -N)

Table is sortable by any column. Clicking an engineer opens their profile drill-down.

### 7.4 Individual Profile Drill-Down

Accessed by clicking an engineer's name. Shows:
- 3 dimension scores with the 4 underlying metrics each (actual value + threshold + score)
- Badge collection (earned this month + historical)
- Monthly score history (line chart, last 12 months)
- Venture and repos contributed to

### 7.5 Badges Tab

- Grid of all available badges with icon, name, description, condition
- Count of engineers who earned each badge this month
- Rarity % (e.g., "12% of engineers earned this")
- Click badge to see the list of earners

### 7.6 Filters

The global filter bar applies:
- **Venture filter**: filter leaderboard to engineers from selected ventures
- **Period**: select scoring month (default: current)

---

## 8. Data Architecture

### 8.1 New Tables

```sql
-- Engineers: auto-detected + curated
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

-- Monthly scores: one row per engineer per month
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

  rank_composite            SMALLINT,
  rank_speed                SMALLINT,
  rank_quality              SMALLINT,
  rank_collaboration        SMALLINT,

  created_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE(engineer_id, scoring_month)
);

-- Badges earned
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
  category        TEXT NOT NULL,
  condition_desc  TEXT NOT NULL,
  icon            TEXT
);
```

### 8.2 Indexes

```sql
CREATE INDEX idx_engineer_scores_month ON engineer_scores(scoring_month);
CREATE INDEX idx_engineer_scores_composite ON engineer_scores(scoring_month, score_composite DESC);
CREATE INDEX idx_engineer_scores_engineer ON engineer_scores(engineer_id, scoring_month);
CREATE INDEX idx_engineer_badges_month ON engineer_badges(scoring_month);
CREATE INDEX idx_engineer_badges_engineer ON engineer_badges(engineer_id);
CREATE INDEX idx_engineers_excluded ON engineers(is_excluded) WHERE NOT is_excluded;
```

### 8.3 Scoring Pipeline

Runs after each LOTL plugin ingestion (extends Task 8 pipeline):

1. **Detect engineers**: Query `repo_snapshots.data_json` for contributor data. Upsert into `engineers` table. Skip excluded engineers.
2. **Extract per-person metrics**: From GitHub API data in `data_json`, extract the 12 metrics per engineer per repo. Aggregate across repos if an engineer contributes to multiple.
3. **Score**: Apply threshold tables to convert raw metrics to 0-100 scores. Compute dimension averages and composite.
4. **Rank**: Sort by composite and each dimension. Assign ranks.
5. **Award badges**: Evaluate badge conditions against scores and raw metrics. Insert into `engineer_badges`.
6. **Store**: Insert `engineer_scores` row per engineer.

### 8.4 Metrics Extraction

The LOTL Claude Code plugin (`lotl-analyzer`) already collects per-contributor data via `gh api`. The following fields need to be attributed per person (not just per repo):

| Metric | GitHub API Source |
|--------|-------------------|
| PR Lead Time | `gh api repos/{owner}/{repo}/pulls?state=closed` — filter by author, compute first commit to merge |
| Coding Time | First commit timestamp to PR created_at, per author |
| PR Throughput | Count of merged PRs per author |
| Deployment Frequency | Releases/deployments attributed to author's merged PRs |
| First Pass Approval Rate | PRs by author where first review = approved |
| Review Iterations | Review cycles on author's PRs |
| PR Size (% Small) | additions + deletions per PR, per author |
| Deployment Failure Rate | Failed deploys linked to author's PRs |
| PR Reviews Given | `gh api repos/{owner}/{repo}/pulls/comments` — count by reviewer |
| Review Cycle Time | Time from review request to review submission, per reviewer |
| Cross-repo PRs | PRs merged in repos outside author's primary repo |
| Time Between Deployments | Venture-level metric, applied equally to team members |
| AI Commit % | `git log --author` filtered for `[ai]` or `Co-authored-by: AI` markers |

---

## 9. API Routes

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/leaderboard?month=2026-02&venture=all` | Individual leaderboard (sorted, filtered) |
| GET | `/api/leaderboard/:github_username` | Individual profile detail |
| GET | `/api/leaderboard/:github_username/history` | 12-month score history |
| GET | `/api/badges?month=2026-02` | All badges earned this month |
| GET | `/api/badges/definitions` | Badge catalog |
| GET | `/api/engineers` | Engineer roster (admin) |
| PUT | `/api/engineers/:id` | Update engineer (exclude, tag, override venture) |

---

## 10. Backlog

| Item | Notes |
|------|-------|
| Venture leaderboard | Gamified venture scoring with dimensions |
| Per-venture individual comparison | Compare engineers within a venture |
| Configurable dimension weights | Adjust Speed/Quality/Collaboration weights via Settings |
| Leaderboard snapshot on Labs CC | Top 3 teaser card on the landing page |
| Threshold auto-calibration | Auto-adjust thresholds based on population distribution |
| Individual profile page | Dedicated page (not just drill-down) with full history |

---

## 11. Integration with Existing System

- **Sidebar**: View 12 added between View 1 (Labs CC) and View 2 (Venture CC)
- **Database**: 4 new tables. No changes to existing tables.
- **Ingestion**: Scoring pipeline runs as a post-processing step after existing ingestion (Task 8). Does not modify existing pipeline.
- **LOTL Plugin (`lotl-analyzer`)**: Needs enhancement to extract per-person metrics (currently extracts per-repo aggregates). The raw data is available in GitHub API responses; the plugin needs to attribute metrics to individual authors/reviewers.
- **URL state**: `/dashboard?view=leaderboard&month=2026-02&venture=all&dim=composite`
- **Phase**: Fits as a Phase 3 or Phase 4 addition (depends on ingestion pipeline being complete)
