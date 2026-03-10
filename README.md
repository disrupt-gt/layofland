# Lay of the Land

Engineering speed metrics dashboard. Track delivery velocity across ventures and engineers using data pulled directly from GitHub.

## What It Does

Venture leads run a Claude Code plugin on their machines that fetches GitHub data (PRs, deployments, commits) and pushes it to a central API. The dashboard visualises five core speed metrics:

| Metric | What It Measures |
|--------|-----------------|
| **Coding Time** | First commit to PR creation |
| **Cycle Time** | PR creation to merge |
| **Lead Time** | First commit to merge |
| **Deployment Frequency** | Deployments per month |
| **PR Throughput** | PRs merged per month |

Engineers are scored monthly using percentile-based composite ranking within their venture.

## Architecture

```
Venture Lead's Machine                     Cloud
┌──────────────────────┐        ┌─────────────────────────────┐
│ Claude Code           │        │ NestJS Backend (:4000)      │
│ └─ /lotl-sync plugin  │──POST──│ └─ POST /api/ingest         │
│    └─ gh api calls    │  API   │ └─ GET  /api/ventures       │
│    └─ Compute metrics │  Key   │ └─ GET  /api/leaderboard    │
└──────────────────────┘        │ └─ GET  /api/engineers/:user │
                                 │                             │
                                 │ Supabase PostgreSQL (8 tables)│
                                 │                             │
                                 │ Next.js Frontend (:3000)    │
                                 │ └─ Venture Overview         │
                                 │ └─ Venture Detail           │
                                 │ └─ Leaderboard              │
                                 │ └─ Engineer Profile         │
                                 └─────────────────────────────┘
```

## Tech Stack

- **Frontend** — Next.js 16, React 19, Tailwind CSS 4, shadcn/ui, Recharts
- **Backend** — NestJS 11, Prisma 7, PostgreSQL 16
- **Database** — Supabase (managed Postgres)
- **Auth** — Supabase magic link (dashboard), API key (plugin ingestion)
- **Data Collection** — Claude Code plugin using `gh` CLI

## Quick Start

### Prerequisites

- Node.js 20+
- Docker & Docker Compose
- A Supabase project (or use the local Docker Postgres for dev)

### Local Development (Docker)

```bash
docker compose up
```

This starts:
- **Frontend** at [http://localhost:3000](http://localhost:3000)
- **Backend** at [http://localhost:4000](http://localhost:4000)
- **PostgreSQL** at localhost:5432 (user: `lotl`, password: `lotl`, db: `lotl`)

The database is automatically initialised from `db/init/001-schema.sql` and seeded with sample data from `db/init/002-dev-seed.sql`.

### Manual Setup

```bash
# Backend
cd backend
cp .env.example .env        # Configure your Supabase credentials
npm install
npx prisma generate
npm run start:dev

# Frontend
cd frontend
cp .env.example .env.local   # Configure API URL + Supabase keys
npm install
npm run dev
```

### Environment Variables

**Backend** (`backend/.env`):
```
DATABASE_URL=postgresql://...          # Supabase or local Postgres connection string
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
SUPABASE_JWT_SECRET=...
PORT=4000
```

**Frontend** (`frontend/.env.local`):
```
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/health` | None | Health check |
| `POST` | `/api/ventures/register` | None | Self-register a venture from CLI |
| `POST` | `/api/ingest` | API Key | Receive metrics from plugin |
| `GET` | `/api/ventures` | JWT | List ventures with latest scores |
| `GET` | `/api/ventures/:slug` | JWT | Venture detail with repos + engineers |
| `POST` | `/api/ventures` | JWT | Create venture (admin) |
| `GET` | `/api/leaderboard` | JWT | Ranked engineers (scoped to venture) |
| `GET` | `/api/engineers/:username` | JWT | Engineer profile + history |

## Data Collection Plugin

The `/lotl-sync` Claude Code plugin lives in `plugin/lotl-sync/SKILL.md`. Venture leads install it and run `/lotl-sync` to:

1. Read config from `.lotl-config.json` (or prompt for setup)
2. Register the venture if first run
3. Fetch merged PRs, commits, and releases via `gh api`
4. Compute coding time, cycle time, and lead time per PR
5. POST the payload to `POST /api/ingest`

**Config file** (`.lotl-config.json` in repo root):
```json
{
  "venture": "Acme",
  "github_org": "acme-corp",
  "api_endpoint": "https://lotl.example.com/api",
  "api_key": "lotl_...",
  "repos": [
    "acme-corp/api-server",
    "acme-corp/dashboard"
  ]
}
```

## Database Schema

8 tables in Supabase PostgreSQL:

```
ventures ──┬── repos ──────── pr_metrics
           ├── sync_runs ──┬─ pr_metrics
           │               └─ deployments
           ├── engineers ──── monthly_engineer_scores
           └── monthly_venture_scores
```

- **ventures** — registered companies/teams
- **repos** — GitHub repositories tracked per venture
- **engineers** — GitHub users, linked to a primary venture
- **sync_runs** — audit trail of plugin sync operations
- **pr_metrics** — raw per-PR timing data
- **deployments** — release/tag-based deployment records
- **monthly_engineer_scores** — aggregated monthly scores with rank
- **monthly_venture_scores** — aggregated monthly venture-level metrics

## Composite Score

Engineers are ranked using percentile-based scoring:

```
composite = (100 - pctl_coding_time)   * 0.2   // lower is better
          + (100 - pctl_cycle_time)    * 0.2   // lower is better
          + (100 - pctl_lead_time)     * 0.2   // lower is better
          + pctl_pr_throughput         * 0.2   // higher is better
          + pctl_deployment_count      * 0.2   // higher is better
```

Percentiles are computed within the same venture for each scoring month.

## Testing

```bash
# Backend unit tests (62 tests)
cd backend && npm test

# Backend unit tests in watch mode
cd backend && npm run test:watch

# Backend E2E tests (25 tests, requires DB)
cd backend && npm run test:e2e

# Frontend component tests
cd frontend && npm test

# Frontend E2E tests
cd frontend && npm run test:e2e
```

## Project Structure

```
layofland/
├── backend/
│   ├── prisma/schema.prisma        # 8 Prisma models
│   ├── src/
│   │   ├── auth/                    # API key + JWT guards
│   │   ├── health/                  # Health check endpoint
│   │   ├── ventures/                # Venture CRUD
│   │   ├── engineers/               # Engineer profiles
│   │   ├── leaderboard/            # Ranked queries
│   │   ├── ingest/                  # Data ingestion + scoring
│   │   └── prisma/                  # Database client
│   └── test/                        # E2E test suites
├── frontend/
│   ├── src/
│   │   ├── app/                     # Next.js App Router pages
│   │   ├── components/              # UI components
│   │   ├── lib/                     # API client, Supabase, utils
│   │   └── hooks/                   # React hooks
│   └── e2e/                         # Playwright tests
├── plugin/
│   └── lotl-sync/SKILL.md          # Claude Code sync plugin
├── db/
│   └── init/                        # Docker Postgres init scripts
├── docker-compose.yml               # Local dev stack
└── docker-compose.prod.yml          # Production deployment
```

## Deployment

### Docker Compose (recommended)

```bash
docker compose -f docker-compose.prod.yml up -d
```

Frontend and backend behind a reverse proxy (Nginx/Caddy), with Supabase as the managed database.

### CI

GitHub Actions pipeline (`.github/workflows/ci.yml`) runs on every push and PR:
- Lint (ESLint)
- Unit tests (Jest / Vitest)
- Build verification
- E2E tests

## License

UNLICENSED — proprietary.
