import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module.js';
import { SupabaseAuthGuard } from '../src/auth/auth.guard.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/**
 * Ventures E2E Tests
 *
 * Tests the full venture lifecycle:
 * 1. Create a venture via POST /api/ventures
 * 2. List ventures via GET /api/ventures
 * 3. Get venture detail via GET /api/ventures/:slug
 * 4. Verify response shapes match expected types
 */
describe('Ventures (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const testVentureName = `E2E Test Venture ${Date.now()}`;
  const testGithubOrg = 'e2e-test-org';
  let createdVentureId: string;
  let createdVentureSlug: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(SupabaseAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    // Clean up test data
    if (prisma && createdVentureId) {
      // Delete in correct order due to FK constraints
      await prisma.monthly_venture_scores.deleteMany({
        where: { venture_id: createdVentureId },
      });
      await prisma.monthly_engineer_scores.deleteMany({
        where: { venture_id: createdVentureId },
      });
      await prisma.deployments.deleteMany({
        where: { repo: { venture_id: createdVentureId } },
      });
      await prisma.pr_metrics.deleteMany({
        where: { repo: { venture_id: createdVentureId } },
      });
      await prisma.sync_runs.deleteMany({
        where: { venture_id: createdVentureId },
      });
      await prisma.repos.deleteMany({
        where: { venture_id: createdVentureId },
      });
      await prisma.engineers.deleteMany({
        where: { primary_venture_id: createdVentureId },
      });
      await prisma.ventures.delete({
        where: { id: createdVentureId },
      });
    }

    if (app) await app.close();
  });

  // -----------------------------------------------------------------------
  // POST /api/ventures — Create a venture
  // -----------------------------------------------------------------------

  it('POST /api/ventures — should create a new venture', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/ventures')
      .send({
        name: testVentureName,
        github_org: testGithubOrg,
      })
      .expect(201);

    expect(response.body).toHaveProperty('id');
    expect(response.body).toHaveProperty('name', testVentureName);
    expect(response.body).toHaveProperty('slug');
    expect(response.body).toHaveProperty('github_org', testGithubOrg);
    expect(response.body).toHaveProperty('api_key');
    expect(response.body.api_key).toMatch(/^lotl_/);
    expect(response.body).toHaveProperty('created_at');

    createdVentureId = response.body.id;
    createdVentureSlug = response.body.slug;
  });

  it('POST /api/ventures — should reject missing name', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/ventures')
      .send({
        github_org: testGithubOrg,
      })
      .expect(400);

    expect(response.body.message).toBeDefined();
  });

  it('POST /api/ventures — should reject missing github_org', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/ventures')
      .send({
        name: 'Some Name',
      })
      .expect(400);

    expect(response.body.message).toBeDefined();
  });

  // -----------------------------------------------------------------------
  // GET /api/ventures — List ventures
  // -----------------------------------------------------------------------

  it('GET /api/ventures — should return a list including the created venture', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/ventures')
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);

    const found = response.body.find(
      (v: Record<string, unknown>) => v.id === createdVentureId,
    ) as Record<string, unknown>;
    expect(found).toBeDefined();
    expect(found.name).toBe(testVentureName);
    expect(found.slug).toBe(createdVentureSlug);
    expect(found.github_org).toBe(testGithubOrg);
    expect(found).toHaveProperty('repo_count', 0);
    expect(found).toHaveProperty('engineer_count', 0);
    expect(found).toHaveProperty('latest_scores');
  });

  // -----------------------------------------------------------------------
  // GET /api/ventures/:slug — Venture detail
  // -----------------------------------------------------------------------

  it('GET /api/ventures/:slug — should return venture detail', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/ventures/${createdVentureSlug}`)
      .expect(200);

    expect(response.body.id).toBe(createdVentureId);
    expect(response.body.name).toBe(testVentureName);
    expect(response.body.slug).toBe(createdVentureSlug);
    expect(response.body.github_org).toBe(testGithubOrg);
    expect(response.body).toHaveProperty('repo_count', 0);
    expect(response.body).toHaveProperty('engineer_count', 0);
    expect(response.body).toHaveProperty('repos');
    expect(response.body).toHaveProperty('engineers');
    expect(response.body).toHaveProperty('monthly_scores');
    expect(Array.isArray(response.body.repos)).toBe(true);
    expect(Array.isArray(response.body.engineers)).toBe(true);
    expect(Array.isArray(response.body.monthly_scores)).toBe(true);
    expect(response.body.repos.length).toBe(0);
    expect(response.body.engineers.length).toBe(0);
  });

  it('GET /api/ventures/:slug — should 404 for unknown slug', async () => {
    await request(app.getHttpServer())
      .get('/api/ventures/non-existent-venture-slug-xyz')
      .expect(404);
  });
});
