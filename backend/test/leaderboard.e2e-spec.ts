import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module.js';
import { SupabaseAuthGuard } from '../src/auth/auth.guard.js';
import { ApiKeyGuard } from '../src/auth/api-key.guard.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/**
 * Leaderboard E2E Tests
 *
 * Tests the full flow:
 * 1. Register a venture + ingest data for multiple engineers
 * 2. Verify leaderboard ranking via GET /api/leaderboard
 * 3. Verify filtering by venture
 * 4. Verify engineer profile via GET /api/engineers/:username
 */
describe('Leaderboard & Engineers (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let ventureId: string;
  let ventureSlug: string;
  const testVentureName = `Leaderboard E2E ${Date.now()}`;
  const testGithubOrg = 'lb-e2e-org';

  const now = new Date();
  const scoringMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(SupabaseAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ApiKeyGuard)
      .useValue({
        canActivate: (context: {
          switchToHttp: () => {
            getRequest: () => Record<string, unknown>;
          };
        }) => {
          const req = context.switchToHttp().getRequest();
          req['venture'] = { id: ventureId };
          return true;
        },
      })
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

    // --- SETUP: Register venture and ingest data ---

    // 1. Register venture
    const registerResponse = await request(app.getHttpServer())
      .post('/api/ventures/register')
      .send({
        name: testVentureName,
        github_org: testGithubOrg,
        repos: [
          {
            github_owner: testGithubOrg,
            github_repo: 'api-server',
            repo_url: `https://github.com/${testGithubOrg}/api-server`,
          },
        ],
      })
      .expect(201);

    ventureId = registerResponse.body.venture_id;
    ventureSlug = registerResponse.body.slug;

    // Update the guard to use the new ventureId (it's already set via closure)

    // 2. Ingest data for 3 engineers with different performance levels
    await request(app.getHttpServer())
      .post('/api/ingest')
      .send({
        venture_slug: ventureSlug,
        synced_at: now.toISOString(),
        triggered_by: 'e2e-leaderboard-setup',
        repos: [
          {
            github_owner: testGithubOrg,
            github_repo: 'api-server',
            repo_url: `https://github.com/${testGithubOrg}/api-server`,
          },
        ],
        engineers: [
          { github_username: 'lb-fast-dev', display_name: 'Fast Dev' },
          { github_username: 'lb-medium-dev', display_name: 'Medium Dev' },
          { github_username: 'lb-slow-dev', display_name: 'Slow Dev' },
        ],
        pr_metrics: [
          // Fast Dev: 3 PRs, fast times
          {
            repo: `${testGithubOrg}/api-server`,
            github_pr_number: 100,
            author_github_username: 'lb-fast-dev',
            first_commit_at: `${scoringMonth}-01T08:00:00Z`,
            pr_created_at: `${scoringMonth}-01T09:00:00Z`,
            pr_merged_at: `${scoringMonth}-01T10:00:00Z`,
            coding_time_hrs: 1.0,
            cycle_time_hrs: 1.0,
            lead_time_hrs: 2.0,
            additions: 50,
            deletions: 10,
          },
          {
            repo: `${testGithubOrg}/api-server`,
            github_pr_number: 101,
            author_github_username: 'lb-fast-dev',
            first_commit_at: `${scoringMonth}-02T08:00:00Z`,
            pr_created_at: `${scoringMonth}-02T10:00:00Z`,
            pr_merged_at: `${scoringMonth}-02T12:00:00Z`,
            coding_time_hrs: 2.0,
            cycle_time_hrs: 2.0,
            lead_time_hrs: 4.0,
            additions: 60,
            deletions: 15,
          },
          {
            repo: `${testGithubOrg}/api-server`,
            github_pr_number: 102,
            author_github_username: 'lb-fast-dev',
            first_commit_at: `${scoringMonth}-03T08:00:00Z`,
            pr_created_at: `${scoringMonth}-03T09:00:00Z`,
            pr_merged_at: `${scoringMonth}-03T11:00:00Z`,
            coding_time_hrs: 1.0,
            cycle_time_hrs: 2.0,
            lead_time_hrs: 3.0,
            additions: 40,
            deletions: 5,
          },
          // Medium Dev: 2 PRs, moderate times
          {
            repo: `${testGithubOrg}/api-server`,
            github_pr_number: 200,
            author_github_username: 'lb-medium-dev',
            first_commit_at: `${scoringMonth}-01T10:00:00Z`,
            pr_created_at: `${scoringMonth}-02T14:00:00Z`,
            pr_merged_at: `${scoringMonth}-03T09:00:00Z`,
            coding_time_hrs: 28.0,
            cycle_time_hrs: 19.0,
            lead_time_hrs: 47.0,
            additions: 150,
            deletions: 30,
          },
          {
            repo: `${testGithubOrg}/api-server`,
            github_pr_number: 201,
            author_github_username: 'lb-medium-dev',
            first_commit_at: `${scoringMonth}-05T08:00:00Z`,
            pr_created_at: `${scoringMonth}-05T12:00:00Z`,
            pr_merged_at: `${scoringMonth}-06T10:00:00Z`,
            coding_time_hrs: 4.0,
            cycle_time_hrs: 22.0,
            lead_time_hrs: 26.0,
            additions: 80,
            deletions: 10,
          },
          // Slow Dev: 1 PR, slow times
          {
            repo: `${testGithubOrg}/api-server`,
            github_pr_number: 300,
            author_github_username: 'lb-slow-dev',
            first_commit_at: `${scoringMonth}-01T10:00:00Z`,
            pr_created_at: `${scoringMonth}-05T14:00:00Z`,
            pr_merged_at: `${scoringMonth}-10T09:00:00Z`,
            coding_time_hrs: 100.0,
            cycle_time_hrs: 115.0,
            lead_time_hrs: 215.0,
            additions: 300,
            deletions: 100,
          },
        ],
        deployments: [
          {
            repo: `${testGithubOrg}/api-server`,
            deployed_at: `${scoringMonth}-01T12:00:00Z`,
            release_tag: 'v2.0.0',
            deploy_type: 'release',
          },
          {
            repo: `${testGithubOrg}/api-server`,
            deployed_at: `${scoringMonth}-05T12:00:00Z`,
            release_tag: 'v2.1.0',
            deploy_type: 'release',
          },
        ],
      })
      .expect(201);
  });

  afterAll(async () => {
    // Clean up test data
    if (prisma && ventureId) {
      await prisma.monthly_venture_scores.deleteMany({
        where: { venture_id: ventureId },
      });
      await prisma.monthly_engineer_scores.deleteMany({
        where: { venture_id: ventureId },
      });
      await prisma.deployments.deleteMany({
        where: { repo: { venture_id: ventureId } },
      });
      await prisma.pr_metrics.deleteMany({
        where: { repo: { venture_id: ventureId } },
      });
      await prisma.sync_runs.deleteMany({
        where: { venture_id: ventureId },
      });
      await prisma.repos.deleteMany({
        where: { venture_id: ventureId },
      });
      await prisma.engineers.deleteMany({
        where: {
          github_username: {
            in: ['lb-fast-dev', 'lb-medium-dev', 'lb-slow-dev'],
          },
        },
      });
      await prisma.ventures.delete({
        where: { id: ventureId },
      });
    }

    if (app) await app.close();
  });

  // -----------------------------------------------------------------------
  // GET /api/leaderboard — Leaderboard ranking
  // -----------------------------------------------------------------------

  it('GET /api/leaderboard — should return ranked engineers for current month', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/leaderboard?month=${scoringMonth}&venture=${ventureSlug}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(3);

    // Verify ranking order (rank 1 = best)
    expect(response.body[0].rank).toBe(1);
    expect(response.body[1].rank).toBe(2);
    expect(response.body[2].rank).toBe(3);

    // Fast dev should be ranked #1 (lowest times, highest throughput)
    expect(response.body[0].engineer.github_username).toBe('lb-fast-dev');
    expect(response.body[0].pr_throughput).toBe(3);

    // Slow dev should be ranked #3 (highest times, lowest throughput)
    expect(response.body[2].engineer.github_username).toBe('lb-slow-dev');
    expect(response.body[2].pr_throughput).toBe(1);

    // Each entry should have the expected shape
    for (const entry of response.body) {
      expect(entry).toHaveProperty('rank');
      expect(entry).toHaveProperty('prev_rank');
      expect(entry).toHaveProperty('rank_change');
      expect(entry).toHaveProperty('engineer');
      expect(entry.engineer).toHaveProperty('github_username');
      expect(entry.engineer).toHaveProperty('display_name');
      expect(entry.engineer).toHaveProperty('avatar_url');
      expect(entry).toHaveProperty('venture_name');
      expect(entry).toHaveProperty('venture_slug');
      expect(entry).toHaveProperty('avg_coding_time_hrs');
      expect(entry).toHaveProperty('avg_cycle_time_hrs');
      expect(entry).toHaveProperty('avg_lead_time_hrs');
      expect(entry).toHaveProperty('pr_throughput');
      expect(entry).toHaveProperty('deployment_count');
      expect(entry).toHaveProperty('composite_score');
    }
  });

  it('GET /api/leaderboard — should return empty for a non-existent venture', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/leaderboard?month=${scoringMonth}&venture=non-existent-slug`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(0);
  });

  it('GET /api/leaderboard — should return empty for a future month', async () => {
    const futureMonth = `${now.getFullYear() + 1}-01`;
    const response = await request(app.getHttpServer())
      .get(`/api/leaderboard?month=${futureMonth}&venture=${ventureSlug}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(0);
  });

  // -----------------------------------------------------------------------
  // GET /api/engineers/:username — Engineer profile
  // -----------------------------------------------------------------------

  it('GET /api/engineers/:username — should return engineer profile', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/engineers/lb-fast-dev')
      .expect(200);

    expect(response.body.github_username).toBe('lb-fast-dev');
    expect(response.body.display_name).toBe('Fast Dev');
    expect(response.body).toHaveProperty('id');
    expect(response.body).toHaveProperty('is_excluded', false);
    expect(response.body).toHaveProperty('primary_venture_id');
    expect(response.body).toHaveProperty('created_at');

    // Monthly scores
    expect(response.body).toHaveProperty('monthly_scores');
    expect(Array.isArray(response.body.monthly_scores)).toBe(true);
    expect(response.body.monthly_scores.length).toBeGreaterThanOrEqual(1);

    const score = response.body.monthly_scores[0];
    expect(score).toHaveProperty('pr_throughput', 3);
    expect(score).toHaveProperty('composite_score');
    expect(score).toHaveProperty('rank', 1);

    // Venture breakdown
    expect(response.body).toHaveProperty('venture_breakdown');
    expect(Array.isArray(response.body.venture_breakdown)).toBe(true);
    expect(response.body.venture_breakdown.length).toBe(1);

    const breakdown = response.body.venture_breakdown[0];
    expect(breakdown).toHaveProperty('venture_name', testVentureName);
    expect(breakdown).toHaveProperty('venture_slug', ventureSlug);
    expect(breakdown).toHaveProperty('scores');
    expect(Array.isArray(breakdown.scores)).toBe(true);
  });

  it('GET /api/engineers/:username — should return slow dev profile with rank 3', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/engineers/lb-slow-dev')
      .expect(200);

    expect(response.body.github_username).toBe('lb-slow-dev');
    expect(response.body.display_name).toBe('Slow Dev');
    expect(response.body.monthly_scores.length).toBeGreaterThanOrEqual(1);
    expect(response.body.monthly_scores[0].pr_throughput).toBe(1);
    expect(response.body.monthly_scores[0].rank).toBe(3);
  });

  it('GET /api/engineers/:username — should 404 for unknown username', async () => {
    await request(app.getHttpServer())
      .get('/api/engineers/non-existent-user-xyz')
      .expect(404);
  });

  // -----------------------------------------------------------------------
  // Composite score validation
  // -----------------------------------------------------------------------

  it('should have correct relative composite scores (fast > medium > slow)', async () => {
    const scores = await prisma.monthly_engineer_scores.findMany({
      where: { venture_id: ventureId },
      include: { engineer: true },
      orderBy: { rank: 'asc' },
    });

    expect(scores.length).toBe(3);

    const fastScore = scores.find(
      (s) => s.engineer.github_username === 'lb-fast-dev',
    );
    const mediumScore = scores.find(
      (s) => s.engineer.github_username === 'lb-medium-dev',
    );
    const slowScore = scores.find(
      (s) => s.engineer.github_username === 'lb-slow-dev',
    );

    expect(fastScore).toBeDefined();
    expect(mediumScore).toBeDefined();
    expect(slowScore).toBeDefined();

    // Fast dev should have the highest composite score
    expect(Number(fastScore!.composite_score)).toBeGreaterThan(
      Number(mediumScore!.composite_score),
    );
    expect(Number(mediumScore!.composite_score)).toBeGreaterThan(
      Number(slowScore!.composite_score),
    );

    // Ranks should match the score ordering
    expect(fastScore!.rank).toBe(1);
    expect(slowScore!.rank).toBe(3);
  });
});
