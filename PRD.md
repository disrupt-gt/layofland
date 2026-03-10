# Lay of the Land Dashboard — Product Requirements Document

**Version**: 4.0
**Date**: 2026-02-18
**Status**: Draft
**Author**: Engineering Leadership
**Companion**: For technical design details (schema, API specs, component tables, wireframes), see [DESIGN.md](./DESIGN.md)

---

## 1. Overview & Vision

The Lay of the Land (LOTL) framework runs monthly automated analysis across portfolio ventures via a **Claude Code plugin** (`lotl-analyzer`), producing structured JSON (`data.json`) with 150+ engineering metrics, maturity scores (0-100), and actionable recommendations per repository. The plugin is shared with each venture team and runs within their Claude Code environment. Today, this data exists as static JSON and markdown files with no interactive visualization.

**Vision**: A flexible, database-backed dashboard that serves as the single pane of glass for engineering health — combining per-venture deep dives with portfolio-wide intelligence. Every metric from every run is explorable, comparable, and trackable over time. Leadership sees portfolio risk and standardization progress at a glance; engineering leads drill into their venture's full maturity profile, technology inventory, and actionable recommendations.

**Design principles**:
- **Flexible by default**: Global filters, comparison modes, and drill-down paths — not rigid page layouts
- **Two-level insights**: Every metric is viewable at Labs level (aggregated across all ventures) and Venture level (single venture deep-dive)
- **Progressive disclosure**: Landing page shows health summary → click to explore dimensions → click to see evidence → click to see raw data
- **Shareable state**: Every filter combination, comparison, and drill-down produces a unique URL that can be shared

---

## 2. Problem Statement

| Problem | Impact |
|---------|--------|
| LOTL output is static JSON/markdown — no interactive exploration | Leadership must manually read reports to extract insights |
| No historical tracking — each run sits alongside previous runs as flat files | Cannot measure progress, regression, or trend direction |
| No aggregate portfolio view — each venture/repo analyzed in isolation | Cross-venture patterns, risks, and standardization gaps are invisible |
| No gap analysis against defined targets | Cannot measure distance to AI-First target state |
| Recommendations are generated but not tracked | No visibility into whether recommendations are addressed month-over-month |
| No way to compare ventures side by side | Cannot identify which venture needs the most investment or is most at risk |
| No "what changed" summary after a new run | Leadership must diff reports manually to find improvements and regressions |

---

## 3. User Personas

### Persona 1: Leadership (CTO / VP Engineering)

**Goals**: Portfolio-level health at a glance, identify systemic risks, track progress toward AI-First targets, justify investment decisions, compare ventures to decide resource allocation.

**Key workflows**:
- Weekly: Open dashboard → see portfolio health index → check for new risks (5 min)
- Monthly (after LOTL plugin run): See "What Changed" briefing → review ventures that declined → check recommendation resolution (30 min)
- Quarterly: Review standards compliance heat map → export for board presentation (15 min)

**Key views**: Labs Command Center, Venture Comparison, Standards Compliance, Investment Prioritization.

### Persona 2: Engineering Lead (per venture)

**Goals**: Understand their venture's maturity breakdown, see what improved/declined since last month, drill into specific dimensions (AI stack, security, architecture), prioritize technical debt, track recommendation resolution.

**Key workflows**:
- After LOTL plugin run: Open venture dashboard → check overall score delta → review sub-dimension changes → check recommendations (15 min)
- Sprint planning: Filter to their venture → sort recommendations by priority → identify next technical debt items (10 min)
- Deep dive: Explore specific dimension (e.g., AI stack detail) → see all tools, models, memory architecture → compare against target (10 min)

**Key views**: Venture Command Center, Dimension Deep-Dives, Trends & Changes, Recommendations Tracker.

### Persona 3: Engineering Manager / Architect (cross-cutting)

**Goals**: Evaluate technology standardization across ventures, identify shared patterns and divergences, track adoption of mandated tools.

**Key workflows**:
- Monthly: Review technology matrix → filter to divergent only → create migration plan
- Ad-hoc: Search for "which ventures use Redis?" or "who has no error tracking?"

**Key views**: Technology Matrix, Standards Compliance, Global Search.

---

## 4. Goals & Success Metrics

### Goals

1. **Visualize** every data point from the LOTL canonical schema (150+ fields) in an interactive, drill-down dashboard
2. **Aggregate** metrics at both Labs level (all ventures combined) and Venture level (per-venture detail)
3. **Track** month-on-month changes for all metrics with auto-generated insights
4. **Compare** ventures side-by-side on any dimension, sub-dimension, or metric
5. **Surface** the highest-impact risks and improvements automatically after each run
6. **Track** recommendation lifecycle (Open → Resolved) with auto-detection
7. **Enable flexibility** through global filters, comparison modes, shareable URLs, and configurable targets
8. **Benchmark delivery speed** across ventures using the 10 standardized SpeedMatrix metrics (see [SpeedMatrix.md](./SpeedMatrix.md))
9. **Score individual engineers** monthly across Speed, Quality, and Collaboration dimensions using SpeedMatrix and GitHub metrics, with badges, achievements, and full transparency (see View 12)

### Success Metrics

| Metric | Target |
|--------|--------|
| Time to insight after a LOTL plugin run | < 5 minutes (vs. 30+ min reading markdown) |
| Data coverage | 100% of canonical schema fields accessible (visualized or drill-down) |
| Historical depth | 12+ months of trend data retained |
| Adoption | All 3 personas using dashboard within 2 months of launch |
| Comparison capability | Any 2+ ventures comparable on any metric in < 3 clicks |
| URL shareability | Every dashboard state produces a shareable URL |
| Delivery speed benchmarking | All 10 SpeedMatrix metrics tracked per venture per month |
| Individual leaderboard adoption | Engineers check their scores at least once per month |
| Individual scoring coverage | 100% of active engineers scored across all 3 dimensions |
| Badge engagement | >= 50% of engineers earn at least 1 badge within 3 months |

---

## 5. Delivery Phases

Features are phased around one dependency: **you cannot display data you cannot ingest**. The MVP delivers one complete user workflow: upload data → see it visualized → act on it.

### Phase 1 — MVP (Weeks 1-6)

| View | Rationale |
|------|---------|
| **View 10: Data Upload** (Steps 1-3, no survey) | Hard dependency — no data means all other views are empty |
| **View 11: Settings** (Ventures + Repos tabs only) | Must register ventures and repos before uploading |
| **View 1: Labs Command Center** | Primary leadership use case — portfolio health + "What Changed" briefing |
| **View 2: Venture CC** (Maturity, Tech Stack, Code Health, Recs tabs only) | Primary engineering lead use case — venture deep-dive + recommendations |
| **View 9: Global Search** | Low implementation cost, high utility for navigating from day one |

**MVP delivers**: Leadership gets portfolio health and "What Changed" monthly briefing. Engineering leads get venture deep-dives and recommendations. The upload workflow is fully functional.

### Phase 2 — Portfolio Intelligence (Weeks 7-12)

Requires 2+ months of accumulated data to be meaningful.

| View | Reason for Phase 2 |
|------|-------------------|
| **View 4: Standards Compliance** | Requires `targets` table to be configured meaningfully |
| **View 5: Technology Matrix** | Needs `technology_inventory` data to accumulate across runs |
| **View 6: Trends & Changes** | Requires 2+ runs for trend lines |
| **View 8: Recommendations Tracker** (Labs-wide) | More valuable after months of recommendation lifecycle data |
| **View 10: Survey form** (Step 4) | Add Section B collection to the upload wizard |
| **View 2: Remaining tabs** | Survey, Repo Breakdown, Specs tabs |
| **View 11: Targets + Upload History tabs** | Now that there are real targets to manage |
| Annotations system | Add annotation capability across all views |

### Phase 3 — Advanced Analysis (Weeks 13+)

| View | Reason for Phase 3 |
|------|-------------------|
| **View 3: Venture Comparison** | Users need months of familiarity with individual views first |
| **View 7: Contributor & Activity** (Labs-wide) | Complex aggregation, lower priority than score-driven views |
| Export (CSV/PNG) | Board presentation exports |

### Phase 4 — Individual Leaderboard (After Ingestion Pipeline)

| View | Reason for Phase 4 |
|------|-------------------|
| **View 12: Leaderboard** (Individual) | Requires per-person metric extraction from GitHub data; depends on ingestion pipeline being complete |
| **Settings: Leaderboard tab** | Engineer exclusions, tagging, venture overrides |

### Dependency Chain

```
DB Schema + Migrations
  └── Settings (Ventures + Repos)
        └── Data Upload (Steps 1-3)
              ├── Labs Command Center
              │     └── Venture Command Center (Tabs 1-3, 7)
              │           └── Global Search
              │                 [MVP COMPLETE]
              ├── Standards Compliance (needs targets)
              ├── Technology Matrix (needs accumulated data)
              ├── Trends & Changes (needs 2+ runs)
              └── Recommendations Tracker (needs 2+ runs)
                    └── Venture Comparison
                          └── Contributor & Activity
                                └── Leaderboard (needs per-person metrics)
```

---

## 6. Authentication

### v1 Approach: Supabase Auth with Magic Link

Full RBAC is out of scope for v1 (see §9 Non-Goals), but the dashboard needs basic access control to prevent anonymous access and track who uploaded what.

**User experience**:
- Users enter their work email on a login page
- Receive a one-time magic link → click → they're in
- Session persists via cookie — no repeated logins
- The `uploaded_by` field on uploads auto-populates from the session email

**Why magic link**:
- 5-20 known internal users — no self-registration needed
- Supabase is already the database — Auth is included at no extra cost
- Zero password management overhead
- Adding users = inviting their email through the Supabase dashboard

**Alternative**: If the team shares a Google Workspace domain, Google OAuth is marginally nicer UX (one-click login). Both options use the same Supabase Auth infrastructure.

**CI/API access**: The `POST /api/ingest` endpoint used by CI pipelines uses a separate API key bearer token (non-interactive). Magic link auth is for the browser UI only.

**Skip for v1**: RBAC, role-based route protection, per-venture access restrictions, user management UI, SSO/SAML.

For implementation details (middleware, session handling, API key validation), see [DESIGN.md §12](./DESIGN.md#12-authentication--session-management).

---

## 7. Features Overview

> **Note**: Views are listed here in logical order (1-12). See §5 for which views ship in which phase.

The dashboard provides 12 views organized in a sidebar navigation with a persistent global filter bar (venture, date range, run, compare mode). All filter states are encoded in the URL for bookmarking and sharing. For detailed component specifications, data sources, and interactions for each view, see [DESIGN.md §4](./DESIGN.md#4-dashboard-views).

### View 1: Labs Command Center (Landing Page)

Portfolio-level health at a glance — the first thing leadership sees. Shows a portfolio health score (0-100) with trend, venture cards with scores and sparklines, a "What Changed This Month" briefing with dimension-level attribution, top risks and improvements, and an investment prioritization table ranking where to focus next. See [DESIGN.md §4.1](./DESIGN.md#view-1-labs-command-center-landing-page) for detailed component specification.

### View 2: Venture Command Center (Per-Venture Deep Dive)

Comprehensive single-venture view with a header summary bar and 9 tabbed sections: Maturity Overview (radar chart + scorecard), Technology Stack (layered diagram + AI detail panel), Code Health & Architecture (security posture, dependencies), Contributor & Activity (commit velocity, bus factor, PR/CI health), **Delivery Speed** (10 SpeedMatrix metrics with Median/P90, cross-venture benchmarks), Specifications & Documentation, Repo Breakdown (multi-repo ventures), Recommendations, and Survey Data. See [DESIGN.md §4.2](./DESIGN.md#view-2-venture-command-center-per-venture-deep-dive) and [SpeedMatrix.md](./SpeedMatrix.md) for detailed component specification.

### View 3: Venture Comparison (Side-by-Side)

Compare 2-4 ventures on any dimension with overlaid radar charts, side-by-side scorecards across all 20 sub-dimensions, technology diffs, delivery speed metric benchmarks, and survey metric comparison. Answers: "How does Vettio compare to Wellows?" See [DESIGN.md §4.3](./DESIGN.md#view-3-venture-comparison-side-by-side) for detailed component specification.

### View 4: Standards Compliance (Gap Analysis)

Heat map showing every venture's alignment with defined targets across all 20 sub-dimensions. Cells are color-coded by gap severity (green/yellow/red) with critical targets visually distinguished. Includes compliance trend line, worst gaps table, and editable target definitions. See [DESIGN.md §4.4](./DESIGN.md#view-4-standards-compliance-gap-analysis) for detailed component specification.

### View 5: Technology Matrix

Portfolio-wide technology comparison across 20+ categories (languages, frameworks, databases, AI tools, etc.). Shows where ventures align and where they diverge, with a fragmentation score, standardization progress bar, and adoption tracker for target technologies. See [DESIGN.md §4.5](./DESIGN.md#view-5-technology-matrix) for detailed component specification.

### View 6: Trends & Changes

Time-series view of any metric for any venture or the portfolio. Configurable line charts with a categorized metric picker (maturity, process, code health, activity, AI stack, **delivery speed**), dimension score panel, delta tables, and technology change tracking (adoptions, removals, upgrades). The delivery speed category exposes all 10 SpeedMatrix metrics as trendable time-series. See [DESIGN.md §4.6](./DESIGN.md#view-6-trends--changes) and [SpeedMatrix.md](./SpeedMatrix.md) for detailed component specification.

### View 7: Contributor & Activity (Labs-wide)

Engineering velocity, delivery speed, and team health across the entire portfolio — commit velocity stacked by venture, bus factor risk table, PR health comparison, CI success rate chart, active contributor trends, and **Delivery Speed Dashboard** powered by the 10 SpeedMatrix metrics (PR Lead Time, Cycle Time, Coding Time, Review Iterations, Approval Rate, Deployment Frequency, Time Between Deployments, PR Throughput, PR Size Distribution, Deployment Failure Rate). Cross-venture benchmarking with Median & P90 breakdowns. See [DESIGN.md §4.7](./DESIGN.md#view-7-contributor--activity-labs-wide) and [SpeedMatrix.md](./SpeedMatrix.md) for detailed specification.

### View 8: Recommendations Tracker (Labs-wide)

Cross-portfolio recommendation management with automatic lifecycle tracking. Recommendations are auto-detected as resolved when the underlying finding disappears in a subsequent LOTL run. Supports assignment, external ticket linking, bulk actions, and grouped/filtered views. See [DESIGN.md §4.8](./DESIGN.md#view-8-recommendations-tracker-labs-wide) for detailed component specification.

### View 9: Global Search

Full-text search across ventures, repos, technologies, recommendations, and annotations. Keyboard shortcut: `/` or `Cmd+K`. Results link directly to the relevant view with context pre-filtered. See [DESIGN.md §4.9](./DESIGN.md#view-9-global-search) for detailed component specification.

### View 10: Data Upload & Venture Survey

Step-by-step upload wizard (Select Venture → Validate → Ingest → Survey) that serves as the primary data ingestion path. Venture leads upload their LOTL plugin output (ZIP or individual JSON files) through the browser — or the plugin auto-uploads directly to the dashboard API — then are prompted to fill/update a Section B survey covering AI usage, process metrics, and tooling. See [DESIGN.md §4.10](./DESIGN.md#view-10-data-upload--venture-survey) for detailed component specification.

### View 11: Settings

Manage ventures (add/edit/archive), repos (link to ventures with configurable weights), target standards (with per-venture overrides), and view full upload history. See [DESIGN.md §4.11](./DESIGN.md#view-11-settings) for detailed component specification.

### View 12: Leaderboard (Individual)

Gamified individual engineer leaderboard scoring all engineers across Disrupt Labs ventures monthly on three dimensions: **Speed** (PR Lead Time, Coding Time, PR Throughput, Deployment Frequency), **Quality** (First Pass Approval Rate, Review Iterations, PR Size Distribution, Deployment Failure Rate), and **Collaboration** (PR Reviews Given, Review Cycle Time, Cross-repo PRs, Time Between Deployments). Each dimension has 4 metrics scored 0-100 using absolute thresholds; the composite score is the equal-weight average of all three. Scores reset monthly, aligned with LOTL plugin runs. Engineers are auto-detected from GitHub commit/PR history and curated by admins (exclude bots, departed engineers). Two tabs: **Individual Leaderboard** (podium for top 3 + full ranking table with dimension filters) and **Badges & Achievements** (gallery of earned badges with rarity %). Badges reward milestones (Speed Demon, Quality First, Team Player, Triple Threat, Shipping Machine, Review Champion, etc.) and AI adoption (AI Pioneer, AI Native via `[ai]` commit markers). Monthly score history and individual profile drill-downs available. Fully transparent — everyone sees everyone's scores. See [DESIGN.md §4.12](./DESIGN.md#view-12-leaderboard-individual) and the [Leaderboard Design Document](./docs/plans/2026-03-05-individual-leaderboard-design.md) for detailed specification.

---

## 8. Section B (Survey) Integration

Section B of the Brief covers 25+ metrics requiring team feedback: IDEs, deployment strategy, AI usage %, rework %, agent tools, etc. Previously collected quarterly via Google Forms — now collected **monthly** as an integrated step in the upload flow (View 10, Step 4).

**Integration approach**:

1. Survey is filled by the venture lead directly in the dashboard as Step 4 of every data upload
2. Previous responses are pre-filled with a changed-first layout — fields likely to change are expanded, stable fields are collapsed
3. Each response stored with full payload, linked to the upload session
4. Dashboard displays survey data in Venture Command Center → Survey Data tab
5. Survey metrics appear with a "Survey: Feb 2026" badge to differentiate from automated (Section A) data
6. Survey data is **not** included in maturity scoring (scores are automated-only for objectivity)

**Section B metrics displayed**:

| Category | Metrics | Visualization |
|----------|---------|---------------|
| AI Usage | % specs AI-generated, % code AI-assisted, % tests AI-generated, % docs AI-generated | Stacked bar per metric (per venture). Trend line showing month-on-month change. |
| Process | % rework, % clarification effort, % releases causing hotfixes/rollbacks/incidents | KPI cards with targets. Red highlight if above threshold. |
| Tooling | IDEs used, diagramming tools, architecture tools, analytics tools, project management tools | List with venture comparison. Cross-venture view in Tech Matrix. |
| Team | Code review process (human / AI-assisted / both), deployment strategy | Category cards with venture comparison. |
| AI Agents | Primary development agents, sub-agents used | List per venture. Adoption chart across portfolio. |
| Release Strategy | Blue-Green, Canary, Progressive delivery | Checklist per venture. |

**Monthly trend**: Since surveys are now collected every upload (monthly), the Survey Data tab shows 12-point trend lines (one year of monthly data). This replaces the previous 4-point quarterly trend and gives much higher-resolution visibility into how AI adoption and process metrics evolve.

**Cross-venture survey comparison**: The Venture Comparison view (View 3) includes a "Survey Metrics" tab when comparing ventures, showing side-by-side AI usage %, process metrics, and tooling differences.

**Labs-level survey insights**: The Labs Command Center "What Changed" panel includes survey-sourced changes when available: "Vettio: AI code assistance increased 40% → 55%" alongside automated metric changes.

For technical details on the survey form layout, JSONB storage structure, pre-fill logic, and skip behavior, see [DESIGN.md §4.10](./DESIGN.md#view-10-data-upload--venture-survey).

---

## 9. Non-Goals / Out of Scope (v1)

| Item | Reason | Consider for |
|------|--------|-------------|
| Real-time data streaming | LOTL plugin runs monthly; near-real-time is unnecessary | v3 if needed |
| Direct GitHub integration (live metrics) | Dashboard consumes LOTL output, not GitHub directly | v2 |
| Full RBAC / per-venture access control | v1 uses Supabase Auth magic link for basic access gating (see §6). Full role-based access control deferred | v2 |
| Alerting / notifications (Slack, email) | Can review on dashboard directly | v2 |
| PDF/PowerPoint export | Markdown reports from LOTL are sufficient | v2 |
| Mobile-responsive design | Desktop-first; leadership uses desktop | v2 |
| Running LOTL analysis from the dashboard | Analysis is triggered via Claude Code plugin | v2 |
| ~~Individual engineer performance tracking~~ | **Moved to scope**: See View 12 (Leaderboard). Individual scoring across Speed, Quality, Collaboration dimensions with monthly reset and badges. | v1 |
| Custom dashboard builder (drag-and-drop widgets) | Fixed views with filters are sufficient for v1 | v3 |

---

## 10. Open Questions

| # | Question | Recommended | Alternatives | Impact |
|---|----------|-------------|-------------|--------|
| 1 | **Frontend framework** | Next.js + shadcn/ui + Recharts | Streamlit, Retool, Grafana | Build effort, extensibility, flexibility |
| 2 | **Hosting** | Supabase + Vercel | Self-hosted PG + VPS, AWS (RDS + ECS) | Infra cost, maintenance |
| 3 | **Ingestion automation** | Claude Code plugin with auto-upload | File watcher, GitHub Action | Data freshness |
| 4 | **Venture-repo mapping** | DB seed script + admin UI | Config file, auto-detect from GitHub org | Setup effort for new ventures |
| 5 | **Target management** | Admin panel in dashboard | DB seed only, config file | How easily targets can be updated |
| 6 | **Multi-repo aggregation** | Weighted average (configurable weights) | Simple average, max score | Affects venture-level scores |
| 7 | **Historical backfill** | Re-run LOTL on existing data | Manual import, start fresh | Trend depth at launch |
| 8 | **Section B survey format** | In-dashboard form (Step 4 of upload — see View 10) | API endpoint for CI-submitted surveys | Monthly workflow integrated with upload |
| 9 | **Annotation visibility** | Visible to all users | Per-user private annotations | Collaboration model |
| 10 | **Comparison limit** | Up to 4 ventures simultaneously | Unlimited | UI complexity |

---

## Appendix: Maturity Scoring Reference

**Dimensions** (0-20 each, 0-100 total):

| Dimension | Sub-dimensions (0-5 each) |
|-----------|--------------------------|
| Development & Code Quality | Testing, CI/CD, Code Quality Tools, Observability |
| Infrastructure & Operations | Cloud Maturity, Containerization, Security, Environments |
| AI/ML Engineering | LLM Integration, Agent Architecture, Memory/RAG, AI Observability |
| Specs & Documentation | Spec Presence, Specs-First Workflow, Documentation Coverage, Process Metrics |
| Architecture & Design | Architecture Clarity, API Design, Integration Patterns, Scalability |

**Classification bands**:

| Score Range | Classification | Color |
|-------------|---------------|-------|
| 0-25 | Traditional | `#DC3545` (Red) |
| 26-50 | AI-Assisted | `#FFC107` (Yellow) |
| 51-75 | AI-Enabled | `#0066CC` (Blue) |
| 76-100 | AI-First | `#00CC66` (Green) |
