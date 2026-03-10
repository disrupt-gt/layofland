# Task 3: Authentication & Project Restructure — Design

**Date**: 2026-03-07
**Status**: Approved

---

## Architecture

Split the monolithic Next.js app into two separate projects:

```
layofland/
├── frontend/              # Next.js 16 (UI only, no API routes)
│   ├── src/
│   │   ├── app/           # Pages (/login, /dashboard, etc.)
│   │   ├── components/    # UI components
│   │   └── lib/
│   │       ├── supabase/  # Supabase browser + server clients (auth only)
│   │       └── utils.ts   # cn() helper
│   ├── package.json
│   └── middleware.ts      # Session refresh, redirect unauthenticated to /login
│
├── backend/               # NestJS (REST API + business logic)
│   ├── src/
│   │   ├── app.module.ts
│   │   ├── main.ts
│   │   ├── auth/
│   │   │   ├── auth.module.ts
│   │   │   ├── auth.guard.ts        # Validates Supabase JWTs
│   │   │   ├── api-key.guard.ts     # Validates Bearer API key for /ingest
│   │   │   └── decorators/
│   │   │       └── current-user.decorator.ts
│   │   ├── prisma/
│   │   │   ├── prisma.module.ts
│   │   │   └── prisma.service.ts
│   │   ├── health/
│   │   │   ├── health.module.ts
│   │   │   └── health.controller.ts  # GET /api/health
│   │   └── config/
│   │       └── env.validation.ts     # Zod env validation
│   ├── prisma/
│   │   └── schema.prisma             # Maps to existing Supabase tables
│   ├── package.json
│   └── tsconfig.json
│
├── db/init/               # Existing SQL files (kept for Docker/reference)
├── docker-compose.yml     # Updated for frontend + backend services
└── docs/, TASKS.md, DESIGN.md, etc.
```

## Auth Flow

```
┌──────────┐     ┌──────────────┐     ┌──────────┐
│ Frontend │────▶│ Supabase Auth│     │          │
│ (Next.js)│◀────│ (magic link) │     │          │
│          │     └──────────────┘     │  NestJS  │
│          │                          │  Backend │
│          │──── JWT in Bearer ──────▶│          │
│          │◀─── JSON response ──────│          │
└──────────┘                          └────┬─────┘
                                           │
                                      ┌────▼─────┐
                                      │  Prisma  │
                                      │    ↓     │
                                      │ Supabase │
                                      │ Postgres │
                                      └──────────┘
```

1. User enters email on `/login` page
2. Frontend calls `supabase.auth.signInWithOtp({ email })`
3. User clicks magic link in email → Supabase sets session
4. Frontend middleware refreshes session, redirects unauthenticated users to `/login`
5. Frontend sends API requests to NestJS with `Authorization: Bearer <supabase-jwt>`
6. NestJS `AuthGuard` validates JWT against Supabase JWKS endpoint
7. NestJS uses Prisma to query Supabase PostgreSQL directly

## Auth Paths

| Client | Auth Method | Validated By |
|--------|------------|--------------|
| Browser (Dashboard) | Supabase magic link → JWT | NestJS AuthGuard (JWKS) |
| CI / CLI (`/api/ingest`) | Bearer API key | NestJS ApiKeyGuard (timing-safe compare) |

## Key Decisions

- **Frontend has NO API routes** — all data fetching goes through NestJS
- **Frontend only uses Supabase for auth** — no direct DB access from browser
- **NestJS uses Prisma** for type-safe database queries via direct PostgreSQL connection
- **JWT validation** uses Supabase's JWKS endpoint (no shared secret needed)
- **`/api/health`** and `/login` are public (no auth required)
- **Dev bypass**: In development mode, optional `DEV_USER_EMAIL` env var to skip magic link

## Environment Variables

### Frontend (.env.local)
```
NEXT_PUBLIC_SUPABASE_URL=https://zxiwjzgopbryntojjguy.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
NEXT_PUBLIC_API_URL=http://localhost:4000  # NestJS backend
```

### Backend (.env)
```
DATABASE_URL=postgresql://...  # Supabase direct connection
SUPABASE_URL=https://zxiwjzgopbryntojjguy.supabase.co
SUPABASE_JWT_SECRET=<jwt-secret>  # For JWT validation
INGEST_API_KEY=<generated-key>    # For CI/CLI ingestion
PORT=4000
```

## What Moves Where

| Current Location | New Location | Notes |
|-----------------|--------------|-------|
| `dashboard/` | `frontend/` | Rename, remove API routes |
| `dashboard/src/app/api/health/` | `backend/src/health/` | NestJS controller |
| `dashboard/src/lib/env.ts` | `backend/src/config/env.validation.ts` | Backend env validation |
| `dashboard/src/lib/db.ts` | Deleted | Replaced by Prisma |
| `dashboard/src/lib/storage.ts` | `backend/src/storage/` | Future: NestJS module |
| `dashboard/src/lib/utils.ts` | `frontend/src/lib/utils.ts` | Stays in frontend |
| (new) | `frontend/src/lib/supabase/` | Supabase auth clients |
| (new) | `frontend/src/middleware.ts` | Session refresh + redirect |
| (new) | `frontend/src/app/login/` | Login page |
| (new) | `backend/src/auth/` | JWT + API key guards |
| (new) | `backend/prisma/schema.prisma` | DB schema |
