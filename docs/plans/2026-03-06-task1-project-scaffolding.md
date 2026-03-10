# Task 1: Project Scaffolding & Infrastructure Setup — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Get the LOTL Dashboard base application running in Docker with CI/CD pipeline ready, a health endpoint, and test infrastructure configured.

**Architecture:** Next.js 15 (App Router, TypeScript, standalone output) with PostgreSQL 16 and MinIO for object storage, all orchestrated via Docker Compose. Vitest for unit/integration tests, Playwright for E2E. GitHub Actions CI pipeline.

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS, shadcn/ui, Recharts, PostgreSQL 16, MinIO, Docker, Vitest, Playwright, GitHub Actions, Zod

---

## Task 1.1: Initialize Next.js Project

**Files:**
- Create: `app/` (Next.js App Router directory)
- Create: `next.config.ts`
- Create: `tsconfig.json`
- Create: `tailwind.config.ts`
- Create: `.eslintrc.json`
- Create: `.prettierrc`

**Step 1: Create Next.js app**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland
npx create-next-app@latest dashboard --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
```

Accept defaults. This creates the `dashboard/` subdirectory with the full Next.js scaffold.

**Step 2: Configure standalone output**

Modify `dashboard/next.config.ts`:

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
};

export default nextConfig;
```

**Step 3: Add Prettier config**

Create `dashboard/.prettierrc`:

```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100,
  "tabWidth": 2
}
```

**Step 4: Install core dependencies**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland/dashboard
npm install recharts zod
npm install -D prettier eslint-config-prettier
```

**Step 5: Initialize shadcn/ui**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland/dashboard
npx shadcn@latest init -d
```

Accept defaults (New York style, Zinc base color).

**Step 6: Verify app starts**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland/dashboard
npm run dev &
sleep 5
curl -s http://localhost:3000 | head -c 200
kill %1
```

Expected: HTML output from Next.js default page.

**Step 7: Commit**

```bash
git add dashboard/
git commit -m "feat: initialize Next.js project with TypeScript, Tailwind, shadcn/ui, Recharts"
```

---

## Task 1.2: Environment Variable Configuration

**Files:**
- Create: `dashboard/.env.example`
- Create: `dashboard/src/lib/env.ts`

**Step 1: Write the failing test**

Create `dashboard/src/lib/__tests__/env.test.ts`:

```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

describe('env validation', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('throws when required DATABASE_URL is missing', async () => {
    delete process.env.DATABASE_URL;
    delete process.env.STORAGE_ENDPOINT;
    delete process.env.STORAGE_ACCESS_KEY;
    delete process.env.STORAGE_SECRET_KEY;

    const { validateEnv } = await import('../env');
    expect(() => validateEnv()).toThrow();
  });

  it('returns parsed env when all required vars are present', async () => {
    process.env.DATABASE_URL = 'postgresql://lotl:lotl@localhost:5432/lotl';
    process.env.STORAGE_ENDPOINT = 'http://localhost:9000';
    process.env.STORAGE_BUCKET = 'uploads';
    process.env.STORAGE_ACCESS_KEY = 'minioadmin';
    process.env.STORAGE_SECRET_KEY = 'minioadmin';

    const { validateEnv } = await import('../env');
    const env = validateEnv();

    expect(env.DATABASE_URL).toBe('postgresql://lotl:lotl@localhost:5432/lotl');
    expect(env.STORAGE_BUCKET).toBe('uploads');
    expect(env.PORT).toBe(3000);
    expect(env.LOG_LEVEL).toBe('info');
  });

  it('uses defaults for optional vars', async () => {
    process.env.DATABASE_URL = 'postgresql://lotl:lotl@localhost:5432/lotl';
    process.env.STORAGE_ENDPOINT = 'http://localhost:9000';
    process.env.STORAGE_ACCESS_KEY = 'minioadmin';
    process.env.STORAGE_SECRET_KEY = 'minioadmin';

    const { validateEnv } = await import('../env');
    const env = validateEnv();

    expect(env.STORAGE_BUCKET).toBe('uploads');
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3000);
    expect(env.LOG_LEVEL).toBe('info');
  });
});
```

**Step 2: Install Vitest and run test to verify it fails**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland/dashboard
npm install -D vitest @vitejs/plugin-react
```

Create `dashboard/vitest.config.ts`:

```typescript
import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/__tests__/**/*.test.ts', 'src/**/__tests__/**/*.test.tsx'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
```

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland/dashboard
npx vitest run src/lib/__tests__/env.test.ts
```

Expected: FAIL — `Cannot find module '../env'`

**Step 3: Write minimal implementation**

Create `dashboard/src/lib/env.ts`:

```typescript
import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  STORAGE_ENDPOINT: z.string().url(),
  STORAGE_BUCKET: z.string().default('uploads'),
  STORAGE_ACCESS_KEY: z.string().min(1),
  STORAGE_SECRET_KEY: z.string().min(1),
  API_KEY_HASH: z.string().optional(),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(): Env {
  return envSchema.parse(process.env);
}
```

**Step 4: Run test to verify it passes**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland/dashboard
npx vitest run src/lib/__tests__/env.test.ts
```

Expected: PASS (3 tests)

**Step 5: Create .env.example**

Create `dashboard/.env.example`:

```bash
# Database
DATABASE_URL=postgresql://lotl:lotl@localhost:5432/lotl

# Object Storage (MinIO for local dev, S3 for production)
STORAGE_ENDPOINT=http://localhost:9000
STORAGE_BUCKET=uploads
STORAGE_ACCESS_KEY=minioadmin
STORAGE_SECRET_KEY=minioadmin

# Authentication (required in production)
# API_KEY_HASH=<bcrypt hash of ingestion API key>

# Application
NODE_ENV=development
PORT=3000
LOG_LEVEL=info
```

**Step 6: Add .env to .gitignore**

Append to `dashboard/.gitignore`:

```
.env
.env.local
```

**Step 7: Commit**

```bash
git add dashboard/src/lib/env.ts dashboard/src/lib/__tests__/env.test.ts dashboard/.env.example dashboard/vitest.config.ts dashboard/.gitignore dashboard/package.json dashboard/package-lock.json
git commit -m "feat: add environment variable validation with Zod"
```

---

## Task 1.3: Health Endpoint (TDD)

**Files:**
- Create: `dashboard/src/app/api/health/route.ts`
- Create: `dashboard/src/app/api/health/__tests__/route.test.ts`
- Create: `dashboard/src/lib/db.ts`
- Create: `dashboard/src/lib/storage.ts`

**Step 1: Write the failing test**

Create `dashboard/src/app/api/health/__tests__/route.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock db and storage modules
vi.mock('@/lib/db', () => ({
  checkDbConnection: vi.fn(),
}));

vi.mock('@/lib/storage', () => ({
  checkStorageConnection: vi.fn(),
}));

import { GET } from '../route';
import { checkDbConnection } from '@/lib/db';
import { checkStorageConnection } from '@/lib/storage';

describe('GET /api/health', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 200 with status ok when all services are connected', async () => {
    vi.mocked(checkDbConnection).mockResolvedValue(true);
    vi.mocked(checkStorageConnection).mockResolvedValue(true);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe('ok');
    expect(body.db).toBe('connected');
    expect(body.storage).toBe('connected');
    expect(body).toHaveProperty('version');
    expect(body).toHaveProperty('uptime_seconds');
  });

  it('returns 503 when database is disconnected', async () => {
    vi.mocked(checkDbConnection).mockResolvedValue(false);
    vi.mocked(checkStorageConnection).mockResolvedValue(true);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.status).toBe('degraded');
    expect(body.db).toBe('disconnected');
    expect(body.storage).toBe('connected');
  });

  it('returns 503 when storage is disconnected', async () => {
    vi.mocked(checkDbConnection).mockResolvedValue(true);
    vi.mocked(checkStorageConnection).mockResolvedValue(false);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.status).toBe('degraded');
    expect(body.db).toBe('connected');
    expect(body.storage).toBe('disconnected');
  });

  it('returns 503 when both services are disconnected', async () => {
    vi.mocked(checkDbConnection).mockResolvedValue(false);
    vi.mocked(checkStorageConnection).mockResolvedValue(false);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.status).toBe('degraded');
    expect(body.db).toBe('disconnected');
    expect(body.storage).toBe('disconnected');
  });
});
```

**Step 2: Run test to verify it fails**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland/dashboard
npx vitest run src/app/api/health/__tests__/route.test.ts
```

Expected: FAIL — `Cannot find module '../route'`

**Step 3: Write minimal implementation**

Create `dashboard/src/lib/db.ts`:

```typescript
export async function checkDbConnection(): Promise<boolean> {
  try {
    // Actual DB connection check will be implemented when we add the DB client (Task 2)
    // For now, check if DATABASE_URL is set
    if (!process.env.DATABASE_URL) return false;
    return true;
  } catch {
    return false;
  }
}
```

Create `dashboard/src/lib/storage.ts`:

```typescript
export async function checkStorageConnection(): Promise<boolean> {
  try {
    // Actual storage check will be implemented when we add the S3 client
    // For now, check if storage env vars are set
    if (!process.env.STORAGE_ENDPOINT) return false;
    return true;
  } catch {
    return false;
  }
}
```

Create `dashboard/src/app/api/health/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import { checkDbConnection } from '@/lib/db';
import { checkStorageConnection } from '@/lib/storage';

const startTime = Date.now();

export async function GET() {
  const [dbConnected, storageConnected] = await Promise.all([
    checkDbConnection(),
    checkStorageConnection(),
  ]);

  const allHealthy = dbConnected && storageConnected;

  const body = {
    status: allHealthy ? 'ok' : 'degraded',
    version: process.env.npm_package_version ?? '0.0.1',
    db: dbConnected ? 'connected' : 'disconnected',
    storage: storageConnected ? 'connected' : 'disconnected',
    uptime_seconds: Math.floor((Date.now() - startTime) / 1000),
  };

  return NextResponse.json(body, { status: allHealthy ? 200 : 503 });
}
```

**Step 4: Run test to verify it passes**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland/dashboard
npx vitest run src/app/api/health/__tests__/route.test.ts
```

Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add dashboard/src/app/api/health/ dashboard/src/lib/db.ts dashboard/src/lib/storage.ts
git commit -m "feat: add GET /api/health endpoint with DB and storage connectivity checks"
```

---

## Task 1.4: Docker Setup

**Files:**
- Create: `dashboard/Dockerfile`
- Create: `docker-compose.yml`
- Create: `docker-compose.test.yml`
- Create: `dashboard/.dockerignore`
- Create: `db/init/.gitkeep`

**Step 1: Create Dockerfile**

Create `dashboard/Dockerfile`:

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

Create `dashboard/.dockerignore`:

```
node_modules
.next
.env
.env.local
*.md
.git
```

**Step 2: Create docker-compose.yml**

Create `docker-compose.yml` (in project root):

```yaml
services:
  app:
    build:
      context: ./dashboard
      dockerfile: Dockerfile
      target: builder
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://lotl:lotl@db:5432/lotl
      STORAGE_ENDPOINT: http://storage:9000
      STORAGE_BUCKET: uploads
      STORAGE_ACCESS_KEY: minioadmin
      STORAGE_SECRET_KEY: minioadmin
    volumes:
      - ./dashboard/src:/app/src
      - ./dashboard/public:/app/public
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
      - ./db/init:/docker-entrypoint-initdb.d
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
      - "9001:9001"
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

**Step 3: Create docker-compose.test.yml**

Create `docker-compose.test.yml` (in project root):

```yaml
services:
  db-test:
    image: postgres:16-alpine
    ports:
      - "5433:5432"
    environment:
      POSTGRES_DB: lotl_test
      POSTGRES_USER: lotl
      POSTGRES_PASSWORD: lotl
    volumes:
      - ./db/init/001-schema.sql:/docker-entrypoint-initdb.d/001-schema.sql
      - ./db/init/002-targets.sql:/docker-entrypoint-initdb.d/002-targets.sql
    tmpfs:
      - /var/lib/postgresql/data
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

**Step 4: Create db/init directory**

Run:
```bash
mkdir -p /Users/mobeen.ahmed/Documents/layofland/db/init
touch /Users/mobeen.ahmed/Documents/layofland/db/init/.gitkeep
```

**Step 5: Verify Docker builds**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland
docker compose build app
```

Expected: Build completes successfully.

**Step 6: Verify docker compose up starts services**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland
docker compose up -d db storage
sleep 5
docker compose ps
```

Expected: `db` shows `healthy`, `storage` shows `running`.

Run:
```bash
docker compose down
```

**Step 7: Commit**

```bash
git add dashboard/Dockerfile dashboard/.dockerignore docker-compose.yml docker-compose.test.yml db/init/.gitkeep
git commit -m "feat: add Docker setup with multi-stage build, compose for dev and test"
```

---

## Task 1.5: Playwright & Test Scripts Setup

**Files:**
- Create: `dashboard/playwright.config.ts`
- Modify: `dashboard/package.json` (add test scripts)

**Step 1: Install Playwright**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland/dashboard
npm install -D @playwright/test
npx playwright install --with-deps chromium
```

**Step 2: Create Playwright config**

Create `dashboard/playwright.config.ts`:

```typescript
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
});
```

**Step 3: Create a passing smoke E2E test**

Create `dashboard/e2e/smoke.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';

test('app loads', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Next/);
});
```

**Step 4: Add test scripts to package.json**

Add to `dashboard/package.json` scripts:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "test:integration": "vitest run --config vitest.config.ts",
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui"
  }
}
```

**Step 5: Verify Vitest runs**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland/dashboard
npm test
```

Expected: All tests pass (env + health tests).

**Step 6: Commit**

```bash
git add dashboard/playwright.config.ts dashboard/e2e/ dashboard/package.json dashboard/package-lock.json
git commit -m "feat: add Playwright config and test scripts"
```

---

## Task 1.6: GitHub Actions CI Pipeline

**Files:**
- Create: `.github/workflows/ci.yml`

**Step 1: Create CI workflow**

Create `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  lint-and-typecheck:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: dashboard
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'
          cache-dependency-path: dashboard/package-lock.json
      - run: npm ci
      - run: npm run lint
      - run: npx tsc --noEmit

  unit-tests:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: dashboard
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'
          cache-dependency-path: dashboard/package-lock.json
      - run: npm ci
      - run: npm test

  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Build Docker image
        run: docker build -t lotl-dashboard:ci ./dashboard
```

**Step 2: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "feat: add GitHub Actions CI pipeline with lint, test, and Docker build"
```

---

## Task 1.7: Verify Full Stack

**Step 1: Run all tests**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland/dashboard
npm test
```

Expected: All unit tests pass.

**Step 2: Verify Docker compose starts everything**

Run:
```bash
cd /Users/mobeen.ahmed/Documents/layofland
docker compose up -d
sleep 10
curl -s http://localhost:3000/api/health | python3 -m json.tool
docker compose down
```

Expected: Health endpoint returns JSON with status, version, db, storage fields.

**Step 3: Final commit**

If any adjustments were needed, commit them:

```bash
git add -A
git commit -m "chore: task 1 scaffolding complete — app, docker, tests, CI"
```

---

## Summary

| Sub-task | What | TDD |
|----------|------|-----|
| 1.1 | Next.js + Tailwind + shadcn/ui + Recharts | Config (no TDD) |
| 1.2 | Environment validation with Zod | Yes — test first |
| 1.3 | GET /api/health endpoint | Yes — test first |
| 1.4 | Dockerfile + docker-compose (dev + test) | Config (verify builds) |
| 1.5 | Playwright + test scripts | Config (smoke test) |
| 1.6 | GitHub Actions CI | Config |
| 1.7 | Full stack verification | Integration check |
