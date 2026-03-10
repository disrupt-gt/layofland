# Task 3: Authentication & Project Restructure — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Split the monolithic Next.js dashboard into a Next.js frontend + NestJS backend, and implement Supabase Auth (magic link) with JWT validation.

**Architecture:** Frontend (Next.js) handles UI and Supabase Auth directly. Backend (NestJS) exposes REST API, validates Supabase JWTs via guard, and uses Prisma for database access. Frontend sends JWT in Authorization header to backend.

**Tech Stack:** Next.js 16, NestJS, Prisma, @supabase/supabase-js, @supabase/ssr, Zod, Vitest, Jest

---

## Task 1: Rename `dashboard/` to `frontend/`

**Files:**
- Rename: `dashboard/` → `frontend/`
- Modify: `docker-compose.yml`
- Modify: `docker-compose.test.yml`
- Modify: `.github/workflows/ci.yml`

**Step 1: Rename the directory**

```bash
mv dashboard frontend
```

**Step 2: Update docker-compose.yml references**

Replace all `./dashboard` references with `./frontend`:

```yaml
services:
  app:
    build:
      context: ./frontend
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
      NEXT_PUBLIC_SUPABASE_URL: ${SUPABASE_URL:-http://localhost:54321}
      NEXT_PUBLIC_SUPABASE_ANON_KEY: ${SUPABASE_ANON_KEY:-}
      NEXT_PUBLIC_API_URL: http://backend:4000
    volumes:
      - ./frontend/src:/app/src
      - ./frontend/public:/app/public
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

**Step 3: Update CI workflow**

Replace all `dashboard` references with `frontend` in `.github/workflows/ci.yml`:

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
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci
      - run: npm run lint
      - run: npx tsc --noEmit

  unit-tests:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci
      - run: npm test

  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Build Docker image
        run: docker build -t lotl-dashboard:ci ./frontend
```

**Step 4: Verify frontend still works**

```bash
cd frontend && npm run build
```

Expected: Build succeeds.

**Step 5: Commit**

```bash
git add -A
git commit -m "refactor: rename dashboard/ to frontend/"
```

---

## Task 2: Clean frontend — remove backend concerns

**Files:**
- Delete: `frontend/src/lib/db.ts`
- Delete: `frontend/src/lib/storage.ts`
- Delete: `frontend/src/lib/env.ts`
- Delete: `frontend/src/lib/__tests__/env.test.ts`
- Delete: `frontend/src/app/api/health/route.ts`
- Delete: `frontend/src/app/api/health/__tests__/route.test.ts`
- Modify: `frontend/src/app/page.tsx`

**Step 1: Remove backend files from frontend**

```bash
rm frontend/src/lib/db.ts
rm frontend/src/lib/storage.ts
rm frontend/src/lib/env.ts
rm -rf frontend/src/lib/__tests__/env.test.ts
rm -rf frontend/src/app/api
```

**Step 2: Update the home page to redirect to /login (temporary)**

Replace `frontend/src/app/page.tsx`:

```tsx
import { redirect } from 'next/navigation';

export default function Home() {
  redirect('/login');
}
```

**Step 3: Verify build**

```bash
cd frontend && npm run build
```

Expected: Build succeeds (schema.test.ts reads from `db/init/` using relative paths — it still works since the file moved from `dashboard/` to `frontend/`, same depth from repo root).

**Step 4: Commit**

```bash
git add -A
git commit -m "refactor: remove backend concerns from frontend"
```

---

## Task 3: Install Supabase packages in frontend

**Files:**
- Modify: `frontend/package.json`
- Create: `frontend/src/lib/supabase/client.ts`
- Create: `frontend/src/lib/supabase/server.ts`
- Create: `frontend/src/lib/supabase/middleware.ts`
- Modify: `frontend/.env.example`

**Step 1: Install Supabase dependencies**

```bash
cd frontend && npm install @supabase/supabase-js @supabase/ssr
```

**Step 2: Create the browser Supabase client**

Create `frontend/src/lib/supabase/client.ts`:

```typescript
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
```

**Step 3: Create the server Supabase client**

Create `frontend/src/lib/supabase/server.ts`:

```typescript
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from Server Component — ignore
          }
        },
      },
    },
  );
}
```

**Step 4: Create the middleware Supabase client helper**

Create `frontend/src/lib/supabase/middleware.ts`:

```typescript
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (
    !user &&
    !request.nextUrl.pathname.startsWith('/login') &&
    !request.nextUrl.pathname.startsWith('/auth')
  ) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
```

**Step 5: Update .env.example**

Replace `frontend/.env.example`:

```bash
# Supabase Auth
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# Backend API
NEXT_PUBLIC_API_URL=http://localhost:4000
```

**Step 6: Verify build**

```bash
cd frontend && npm run build
```

Expected: Build succeeds.

**Step 7: Commit**

```bash
git add -A
git commit -m "feat: add Supabase client helpers for auth"
```

---

## Task 4: Add Next.js middleware for route protection

**Files:**
- Create: `frontend/src/middleware.ts`

**Step 1: Create the middleware**

Create `frontend/src/middleware.ts`:

```typescript
import { type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
```

**Step 2: Verify build**

```bash
cd frontend && npm run build
```

Expected: Build succeeds.

**Step 3: Commit**

```bash
git add frontend/src/middleware.ts
git commit -m "feat: add Next.js middleware for session refresh and route protection"
```

---

## Task 5: Create login page

**Files:**
- Create: `frontend/src/app/login/page.tsx`
- Create: `frontend/src/app/login/actions.ts`
- Create: `frontend/src/app/auth/callback/route.ts`

**Step 1: Create the login server action**

Create `frontend/src/app/login/actions.ts`:

```typescript
'use server';

import { createClient } from '@/lib/supabase/server';

export async function signInWithMagicLink(formData: FormData) {
  const supabase = await createClient();
  const email = formData.get('email') as string;

  if (!email) {
    return { error: 'Email is required' };
  }

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'}/auth/callback`,
    },
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}
```

**Step 2: Create the login page**

Create `frontend/src/app/login/page.tsx`:

```tsx
'use client';

import { useState } from 'react';
import { signInWithMagicLink } from './actions';

export default function LoginPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError(null);

    const result = await signInWithMagicLink(formData);

    if (result.error) {
      setError(result.error);
      setLoading(false);
    } else {
      setSent(true);
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="w-full max-w-sm space-y-6 rounded-lg border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="space-y-2 text-center">
            <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              We sent a magic link to your email. Click the link to sign in.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
      <div className="w-full max-w-sm space-y-6 rounded-lg border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Lay of the Land</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Sign in with your email to continue
          </p>
        </div>

        <form action={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium leading-none">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              placeholder="you@company.com"
              className="flex h-10 w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 focus-visible:ring-offset-2 dark:border-zinc-800 dark:bg-zinc-950 dark:ring-offset-zinc-950 dark:placeholder:text-zinc-400 dark:focus-visible:ring-zinc-300"
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-10 w-full items-center justify-center rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {loading ? 'Sending...' : 'Send Magic Link'}
          </button>
        </form>
      </div>
    </div>
  );
}
```

**Step 3: Create the auth callback route**

Create `frontend/src/app/auth/callback/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/';

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_failed`);
}
```

**Step 4: Verify build**

```bash
cd frontend && npm run build
```

Expected: Build succeeds.

**Step 5: Commit**

```bash
git add -A
git commit -m "feat: add login page with magic link and auth callback"
```

---

## Task 6: Scaffold NestJS backend

**Files:**
- Create: `backend/` (entire NestJS project)

**Step 1: Initialize NestJS project**

```bash
cd /Users/mobeen.ahmed/Documents/layofland
npx @nestjs/cli new backend --package-manager npm --skip-git --strict
```

**Step 2: Install dependencies**

```bash
cd backend
npm install @nestjs/config @prisma/client zod
npm install -D prisma
```

**Step 3: Clean up generated files**

Remove the default NestJS test files and controller/service that we don't need:

```bash
rm backend/src/app.controller.ts backend/src/app.controller.spec.ts backend/src/app.service.ts
```

**Step 4: Update app.module.ts**

Replace `backend/src/app.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    HealthModule,
  ],
})
export class AppModule {}
```

**Step 5: Update main.ts**

Replace `backend/src/main.ts`:

```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
    credentials: true,
  });
  await app.listen(process.env.PORT ?? 4000);
}
bootstrap();
```

**Step 6: Verify build**

```bash
cd backend && npm run build
```

Expected: Build succeeds (will have errors from missing modules — we create those in next tasks).

**Step 7: Commit**

```bash
git add backend/
git commit -m "feat: scaffold NestJS backend project"
```

---

## Task 7: Add Prisma with schema

**Files:**
- Create: `backend/prisma/schema.prisma`
- Create: `backend/src/prisma/prisma.module.ts`
- Create: `backend/src/prisma/prisma.service.ts`

**Step 1: Initialize Prisma**

```bash
cd backend && npx prisma init --datasource-provider postgresql
```

**Step 2: Pull schema from Supabase (introspect)**

Set the DATABASE_URL in `backend/.env` to the Supabase direct connection string, then:

```bash
cd backend && npx prisma db pull
```

This generates `prisma/schema.prisma` from the existing Supabase tables.

**Step 3: Generate Prisma client**

```bash
cd backend && npx prisma generate
```

**Step 4: Create Prisma service**

Create `backend/src/prisma/prisma.service.ts`:

```typescript
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

**Step 5: Create Prisma module**

Create `backend/src/prisma/prisma.module.ts`:

```typescript
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

**Step 6: Verify build**

```bash
cd backend && npm run build
```

Expected: Build succeeds.

**Step 7: Commit**

```bash
git add backend/prisma/ backend/src/prisma/
git commit -m "feat: add Prisma with schema introspected from Supabase"
```

---

## Task 8: Add health endpoint to backend

**Files:**
- Create: `backend/src/health/health.module.ts`
- Create: `backend/src/health/health.controller.ts`
- Create: `backend/src/health/health.controller.spec.ts`

**Step 1: Write the failing test**

Create `backend/src/health/health.controller.spec.ts`:

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { PrismaService } from '../prisma/prisma.service';

describe('HealthController', () => {
  let controller: HealthController;
  let prisma: { $queryRaw: jest.Mock };

  beforeEach(async () => {
    prisma = { $queryRaw: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('returns ok when DB is connected', async () => {
    prisma.$queryRaw.mockResolvedValue([{ result: 1 }]);
    const result = await controller.check();
    expect(result.status).toBe('ok');
    expect(result.db).toBe('connected');
  });

  it('returns degraded when DB fails', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));
    const result = await controller.check();
    expect(result.status).toBe('degraded');
    expect(result.db).toBe('disconnected');
  });
});
```

**Step 2: Run test to verify it fails**

```bash
cd backend && npm test -- --testPathPattern=health
```

Expected: FAIL — module not found.

**Step 3: Create the health controller**

Create `backend/src/health/health.controller.ts`:

```typescript
import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    let dbConnected = false;

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbConnected = true;
    } catch {
      dbConnected = false;
    }

    return {
      status: dbConnected ? 'ok' : 'degraded',
      version: process.env.npm_package_version ?? '0.0.1',
      db: dbConnected ? 'connected' : 'disconnected',
      uptime_seconds: Math.floor(process.uptime()),
    };
  }
}
```

**Step 4: Create the health module**

Create `backend/src/health/health.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

@Module({
  controllers: [HealthController],
})
export class HealthModule {}
```

**Step 5: Run test to verify it passes**

```bash
cd backend && npm test -- --testPathPattern=health
```

Expected: PASS.

**Step 6: Commit**

```bash
git add backend/src/health/
git commit -m "feat: add GET /api/health endpoint to NestJS backend"
```

---

## Task 9: Add Supabase JWT auth guard

**Files:**
- Create: `backend/src/auth/auth.module.ts`
- Create: `backend/src/auth/auth.guard.ts`
- Create: `backend/src/auth/auth.guard.spec.ts`
- Create: `backend/src/auth/decorators/current-user.decorator.ts`

**Step 1: Install JWT dependency**

```bash
cd backend && npm install @nestjs/passport passport passport-jwt jwks-rsa
npm install -D @types/passport-jwt
```

**Step 2: Write the failing test for AuthGuard**

Create `backend/src/auth/auth.guard.spec.ts`:

```typescript
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseAuthGuard } from './auth.guard';

describe('SupabaseAuthGuard', () => {
  let guard: SupabaseAuthGuard;
  let configService: { get: jest.Mock };

  beforeEach(() => {
    configService = {
      get: jest.fn((key: string) => {
        if (key === 'SUPABASE_JWT_SECRET') return 'test-secret';
        if (key === 'SUPABASE_URL') return 'https://test.supabase.co';
        return undefined;
      }),
    };
    guard = new SupabaseAuthGuard(configService as unknown as ConfigService);
  });

  function mockContext(authHeader?: string): ExecutionContext {
    const request = {
      headers: authHeader ? { authorization: authHeader } : {},
    };
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  }

  it('throws UnauthorizedException when no authorization header', async () => {
    await expect(guard.canActivate(mockContext())).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('throws UnauthorizedException for non-Bearer token', async () => {
    await expect(
      guard.canActivate(mockContext('Basic abc123')),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException for invalid JWT', async () => {
    await expect(
      guard.canActivate(mockContext('Bearer invalid.token.here')),
    ).rejects.toThrow(UnauthorizedException);
  });
});
```

**Step 3: Run test to verify it fails**

```bash
cd backend && npm test -- --testPathPattern=auth.guard
```

Expected: FAIL — module not found.

**Step 4: Create the auth guard**

Create `backend/src/auth/auth.guard.ts`:

```typescript
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid authorization header');
    }

    const token = authHeader.slice(7);

    try {
      const supabase = createClient(
        this.config.get<string>('SUPABASE_URL')!,
        this.config.get<string>('SUPABASE_ANON_KEY')!,
      );

      const { data, error } = await supabase.auth.getUser(token);

      if (error || !data.user) {
        throw new UnauthorizedException('Invalid or expired token');
      }

      request.user = data.user;
      return true;
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Token validation failed');
    }
  }
}
```

**Step 5: Install supabase in backend**

```bash
cd backend && npm install @supabase/supabase-js
```

**Step 6: Create the current-user decorator**

Create `backend/src/auth/decorators/current-user.decorator.ts`:

```typescript
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
```

**Step 7: Create auth module**

Create `backend/src/auth/auth.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { SupabaseAuthGuard } from './auth.guard';

@Module({
  providers: [SupabaseAuthGuard],
  exports: [SupabaseAuthGuard],
})
export class AuthModule {}
```

**Step 8: Update app.module.ts to include AuthModule**

Replace `backend/src/app.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    HealthModule,
  ],
})
export class AppModule {}
```

**Step 9: Run tests**

```bash
cd backend && npm test -- --testPathPattern=auth.guard
```

Expected: PASS.

**Step 10: Commit**

```bash
git add backend/src/auth/
git commit -m "feat: add Supabase JWT auth guard for NestJS"
```

---

## Task 10: Add API key guard for ingestion endpoint

**Files:**
- Create: `backend/src/auth/api-key.guard.ts`
- Create: `backend/src/auth/api-key.guard.spec.ts`

**Step 1: Write the failing test**

Create `backend/src/auth/api-key.guard.spec.ts`:

```typescript
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiKeyGuard } from './api-key.guard';

describe('ApiKeyGuard', () => {
  const API_KEY = 'a'.repeat(64);
  let guard: ApiKeyGuard;

  beforeEach(() => {
    const configService = {
      get: jest.fn((key: string) => {
        if (key === 'INGEST_API_KEY') return API_KEY;
        return undefined;
      }),
    };
    guard = new ApiKeyGuard(configService as unknown as ConfigService);
  });

  function mockContext(authHeader?: string): ExecutionContext {
    const request = {
      headers: authHeader ? { authorization: authHeader } : {},
    };
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  }

  it('allows valid API key', () => {
    expect(guard.canActivate(mockContext(`Bearer ${API_KEY}`))).toBe(true);
  });

  it('rejects missing header', () => {
    expect(() => guard.canActivate(mockContext())).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects wrong key', () => {
    expect(() => guard.canActivate(mockContext('Bearer wrongkey'))).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects non-Bearer scheme', () => {
    expect(() =>
      guard.canActivate(mockContext(`Basic ${API_KEY}`)),
    ).toThrow(UnauthorizedException);
  });
});
```

**Step 2: Run test to verify it fails**

```bash
cd backend && npm test -- --testPathPattern=api-key
```

Expected: FAIL — module not found.

**Step 3: Create the API key guard**

Create `backend/src/auth/api-key.guard.ts`:

```typescript
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly apiKey: string;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('INGEST_API_KEY') ?? '';
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid authorization header');
    }

    const key = authHeader.slice(7);

    if (!this.apiKey || key.length !== this.apiKey.length) {
      throw new UnauthorizedException('Invalid API key');
    }

    const valid = timingSafeEqual(Buffer.from(key), Buffer.from(this.apiKey));

    if (!valid) {
      throw new UnauthorizedException('Invalid API key');
    }

    return true;
  }
}
```

**Step 4: Run tests**

```bash
cd backend && npm test -- --testPathPattern=api-key
```

Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/auth/api-key.guard.*
git commit -m "feat: add API key guard for ingestion endpoint"
```

---

## Task 11: Update backend .env and docker-compose for both services

**Files:**
- Create: `backend/.env.example`
- Modify: `docker-compose.yml` (add backend service)
- Modify: `.github/workflows/ci.yml` (add backend jobs)

**Step 1: Create backend .env.example**

Create `backend/.env.example`:

```bash
# Database (Supabase direct connection)
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key

# Ingestion API Key (generate with: openssl rand -hex 32)
INGEST_API_KEY=

# Application
FRONTEND_URL=http://localhost:3000
PORT=4000
NODE_ENV=development
```

**Step 2: Update docker-compose.yml to add backend service**

Add the backend service to `docker-compose.yml`:

```yaml
services:
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
      target: builder
    ports:
      - "3000:3000"
    environment:
      NEXT_PUBLIC_SUPABASE_URL: ${SUPABASE_URL:-http://localhost:54321}
      NEXT_PUBLIC_SUPABASE_ANON_KEY: ${SUPABASE_ANON_KEY:-}
      NEXT_PUBLIC_API_URL: http://backend:4000
    volumes:
      - ./frontend/src:/app/src
      - ./frontend/public:/app/public
    depends_on:
      - backend
    command: npm run dev

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - "4000:4000"
    environment:
      DATABASE_URL: postgresql://lotl:lotl@db:5432/lotl
      SUPABASE_URL: ${SUPABASE_URL:-http://localhost:54321}
      SUPABASE_ANON_KEY: ${SUPABASE_ANON_KEY:-}
      INGEST_API_KEY: ${INGEST_API_KEY:-}
      FRONTEND_URL: http://frontend:3000
      PORT: 4000
    volumes:
      - ./backend/src:/app/src
    depends_on:
      db:
        condition: service_healthy
    command: npm run start:dev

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

**Step 3: Create backend Dockerfile**

Create `backend/Dockerfile`:

```dockerfile
# ---- Build stage ----
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

# ---- Production stage ----
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN addgroup -S lotl && adduser -S lotl -G lotl
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

USER lotl
EXPOSE 4000
CMD ["node", "dist/main"]
```

**Step 4: Update CI to include backend jobs**

Replace `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  frontend-lint:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci
      - run: npm run lint
      - run: npx tsc --noEmit

  frontend-test:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci
      - run: npm test

  frontend-build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Build frontend Docker image
        run: docker build -t lotl-frontend:ci ./frontend

  backend-lint:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: backend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'
          cache-dependency-path: backend/package-lock.json
      - run: npm ci
      - run: npm run lint
      - run: npx tsc --noEmit

  backend-test:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: backend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'
          cache-dependency-path: backend/package-lock.json
      - run: npm ci
      - run: npx prisma generate
      - run: npm test

  backend-build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Build backend Docker image
        run: docker build -t lotl-backend:ci ./backend
```

**Step 5: Commit**

```bash
git add -A
git commit -m "feat: add docker-compose and CI for frontend + backend"
```

---

## Task 12: Update frontend schema test path

**Files:**
- Modify: `frontend/src/lib/__tests__/schema.test.ts`

**Step 1: Verify the relative path still works**

The `schema.test.ts` uses `join(__dirname, '..', '..', '..', '..', 'db', 'init')`. Since we renamed `dashboard/` → `frontend/`, the relative depth is the same. Verify:

```bash
cd frontend && npm test
```

If it passes, no change needed. If the path is wrong, update the relative path in the test.

**Step 2: Commit (if changes needed)**

```bash
git add -A
git commit -m "fix: update schema test path after rename"
```

---

## Summary

| Task | Description | Key Files |
|------|-------------|-----------|
| 1 | Rename dashboard → frontend | docker-compose, CI |
| 2 | Remove backend concerns from frontend | Delete db.ts, storage.ts, env.ts, /api routes |
| 3 | Install Supabase + create client helpers | client.ts, server.ts, middleware.ts |
| 4 | Add Next.js middleware (route protection) | middleware.ts |
| 5 | Create login page + auth callback | login/page.tsx, auth/callback/route.ts |
| 6 | Scaffold NestJS backend | backend/ project |
| 7 | Add Prisma with introspected schema | schema.prisma, prisma.service.ts |
| 8 | Add health endpoint to backend | health.controller.ts + test |
| 9 | Add Supabase JWT auth guard | auth.guard.ts + test |
| 10 | Add API key guard for ingestion | api-key.guard.ts + test |
| 11 | Docker + CI for both services | docker-compose.yml, ci.yml |
| 12 | Verify frontend tests still pass | schema.test.ts path check |
