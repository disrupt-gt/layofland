# Archive Note — V1 Implementation Reset

**Date**: 2026-03-09
**Reason**: Adopting a new, simpler strategy. All previous implementation code (frontend, backend, database, Docker, CI) has been archived and removed from main.

## What was archived
The `archive/v1` git branch preserves the full state of the v1 implementation, including:
- **Frontend**: Next.js app with TypeScript, Tailwind, shadcn/ui, Recharts, Supabase auth
- **Backend**: NestJS app with Prisma, Supabase JWT auth, API key guard
- **Database**: Schema, seed data, migrations
- **Infrastructure**: Docker (multi-stage), docker-compose (dev + test), GitHub Actions CI
- **Features**: Login/auth, health endpoints, middleware, route protection

## How to access
```bash
git checkout archive/v1
```

## What remains on main
Planning and reference documents only:
- Brief.md, DESIGN.md, PRD.md, TASKS.md, SpeedMatrix.md
- lay-of-the-land.md, docs/, mockups/, Wellows/, vettio/

## New direction
Starting fresh with a simpler strategy and implementation approach.
