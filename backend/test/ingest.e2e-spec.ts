import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module.js';
import { SupabaseAuthGuard } from '../src/auth/auth.guard.js';
import { ApiKeyGuard } from '../src/auth/api-key.guard.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/**
 * Ingest E2E Tests
 *
 * Tests the full ingestion pipeline:
 * 1. Register a venture via POST /api/ventures/register
 * 2. Ingest PR metrics + deployments via POST /api/ingest
 * 3. Verify data is stored correctly in the database
 * 4. Verify monthly scores are computed
 * 5. Re-sync (idempotency) — verify data is updated, not duplicated
 */
describe('Ingest (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  // Track data for cleanup
  let registeredVentureId: string;
  let registeredSlug: string;
  const testVentureName = `Ingest E2E ${Date.now()}`;
  const testGithubOrg = 'ingest-e2e-org';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(SupabaseAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ApiKeyGuard)
      .useValue({
        canActivate: (_context: {
          switchToHttp: () => { getRequest: () => Record<string, unknown> };
        }) => {
          // Simulate the guard setting req.venture after validation
          // We'll set this dynamically in the ingest tests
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
  });

  afterAll(async () => {
    // Clean up test data in FK order
    if (prisma && registeredVentureId) {
      await prisma.monthly_venture_scores.deleteMany({
        where: { venture_id: registeredVentureId },
      });
      await prisma.monthly_engineer_scores.deleteMany({
        where: { venture_id: registeredVentureId },
      });
      await prisma.deployments.deleteMany({
        where: { repo: { venture_id: registeredVentureId } },
      });
      await prisma.pr_metrics.deleteMany({
        where: { repo: { venture_id: registeredVentureId } },
      });
      await prisma.sync_runs.deleteMany({
        where: { venture_id: registeredVentureId },
      });
      await prisma.repos.deleteMany({
        where: { venture_id: registeredVentureId },
      });
      // Clean up engineers created by this test
      await prisma.engineers.deleteMany({
        where: {
          github_username: {
            in: ['e2e-alice', 'e2e-bob'],
          },
        },
      });
      await prisma.ventures.delete({
        where: { id: registeredVentureId },
      });
    }

    if (app) await app.close();
  });

  // -----------------------------------------------------------------------
  // POST /api/ventures/register — Self-register a venture
  // -----------------------------------------------------------------------

  it('POST /api/ventures/register — should register a new venture', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/ventures/register')
      .send({
        name: testVentureName,
        github_org: testGithubOrg,
        repos: [
          {
            github_owner: testGithubOrg,
            github_repo: 'core-service',
            repo_url: `https://github.com/${testGithubOrg}/core-service`,
          },
          {
            github_owner: testGithubOrg,
            github_repo: 'web-app',
            repo_url: `https://github.com/${testGithubOrg}/web-app`,
          },
        ],
      })
      .expect(201);

    expect(response.body).toHaveProperty('venture_id');
    expect(response.body).toHaveProperty('slug');
    expect(response.body).toHaveProperty('api_key');
    expect(response.body).toHaveProperty('repos_created', 2);
    expect(response.body.api_key).toMatch(/^lotl_/);

    registeredVentureId = response.body.venture_id;
    registeredSlug = response.body.slug;
  });

  it('POST /api/ventures/register — should reject missing fields', async () => {
    await request(app.getHttpServer())
      .post('/api/ventures/register')
      .send({ name: 'Test' })
      .expect(400);
  });

  // -----------------------------------------------------------------------
  // POST /api/ingest — Ingest PR metrics + deployments
  // -----------------------------------------------------------------------

  it('POST /api/ingest — should ingest PR metrics and deployments', async () => {
    // Since we overrode ApiKeyGuard, we need to set req.venture manually.
    // Use a direct approach: call the service via the API, but since guard
    // is bypassed, we need to set the venture on the request. The guard
    // normally sets req.venture, but our mock doesn't. So let's use the
    // ingest endpoint by overriding the guard properly.

    // Re-override the guard to inject the venture
    const ingestApp = await createAppWithVentureGuard(registeredVentureId);

    const now = new Date();
    const scoringMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const syncedAt = now.toISOString();

    const response = await request(ingestApp.getHttpServer())
      .post('/api/ingest')
      .send({
        venture_slug: registeredSlug,
        synced_at: syncedAt,
        triggered_by: 'e2e-test',
        repos: [
          {
            github_owner: testGithubOrg,
            github_repo: 'core-service',
            repo_url: `https://github.com/${testGithubOrg}/core-service`,
          },
        ],
        engineers: [
          {
            github_username: 'e2e-alice',
            display_name: 'Alice E2E',
            avatar_url: 'https://example.com/alice.png',
          },
          {
            github_username: 'e2e-bob',
            display_name: 'Bob E2E',
            avatar_url: 'https://example.com/bob.png',
          },
        ],
        pr_metrics: [
          {
            repo: `${testGithubOrg}/core-service`,
            github_pr_number: 1,
            author_github_username: 'e2e-alice',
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
            repo: `${testGithubOrg}/core-service`,
            github_pr_number: 2,
            author_github_username: 'e2e-alice',
            first_commit_at: `${scoringMonth}-05T08:00:00Z`,
            pr_created_at: `${scoringMonth}-05T12:00:00Z`,
            pr_merged_at: `${scoringMonth}-06T10:00:00Z`,
            coding_time_hrs: 4.0,
            cycle_time_hrs: 22.0,
            lead_time_hrs: 26.0,
            additions: 80,
            deletions: 10,
          },
          {
            repo: `${testGithubOrg}/core-service`,
            github_pr_number: 3,
            author_github_username: 'e2e-bob',
            first_commit_at: `${scoringMonth}-03T09:00:00Z`,
            pr_created_at: `${scoringMonth}-04T11:00:00Z`,
            pr_merged_at: `${scoringMonth}-05T16:00:00Z`,
            coding_time_hrs: 26.0,
            cycle_time_hrs: 29.0,
            lead_time_hrs: 55.0,
            additions: 200,
            deletions: 50,
          },
        ],
        deployments: [
          {
            repo: `${testGithubOrg}/core-service`,
            deployed_at: `${scoringMonth}-03T10:00:00Z`,
            release_tag: 'v1.0.0',
            deploy_type: 'release',
          },
          {
            repo: `${testGithubOrg}/core-service`,
            deployed_at: `${scoringMonth}-06T11:00:00Z`,
            release_tag: 'v1.1.0',
            deploy_type: 'release',
          },
        ],
      })
      .expect(201);

    expect(response.body).toHaveProperty('sync_run_id');
    expect(response.body.status).toBe('completed');
    expect(response.body.pr_count).toBe(3);
    expect(response.body.deploy_count).toBe(2);
    expect(response.body.scores_computed).toBe(true);

    await ingestApp.close();
  });

  // -----------------------------------------------------------------------
  // Verify data is stored in the database
  // -----------------------------------------------------------------------

  it('should have stored PR metrics in the database', async () => {
    const prMetrics = await prisma.pr_metrics.findMany({
      where: { repo: { venture_id: registeredVentureId } },
      orderBy: { github_pr_number: 'asc' },
    });

    expect(prMetrics.length).toBe(3);
    expect(prMetrics[0].github_pr_number).toBe(1);
    expect(prMetrics[0].author_github_username).toBe('e2e-alice');
    expect(Number(prMetrics[0].coding_time_hrs)).toBe(28);
    expect(prMetrics[1].github_pr_number).toBe(2);
    expect(prMetrics[1].author_github_username).toBe('e2e-alice');
    expect(prMetrics[2].github_pr_number).toBe(3);
    expect(prMetrics[2].author_github_username).toBe('e2e-bob');
  });

  it('should have stored deployments in the database', async () => {
    const deployments = await prisma.deployments.findMany({
      where: { repo: { venture_id: registeredVentureId } },
      orderBy: { deployed_at: 'asc' },
    });

    expect(deployments.length).toBe(2);
    expect(deployments[0].release_tag).toBe('v1.0.0');
    expect(deployments[1].release_tag).toBe('v1.1.0');
  });

  it('should have created a completed sync run', async () => {
    const syncRuns = await prisma.sync_runs.findMany({
      where: { venture_id: registeredVentureId },
    });

    expect(syncRuns.length).toBe(1);
    expect(syncRuns[0].status).toBe('completed');
    expect(syncRuns[0].pr_count).toBe(3);
    expect(syncRuns[0].deploy_count).toBe(2);
    expect(syncRuns[0].triggered_by).toBe('e2e-test');
    expect(syncRuns[0].completed_at).not.toBeNull();
  });

  it('should have upserted engineers', async () => {
    const alice = await prisma.engineers.findUnique({
      where: { github_username: 'e2e-alice' },
    });
    const bob = await prisma.engineers.findUnique({
      where: { github_username: 'e2e-bob' },
    });

    expect(alice).not.toBeNull();
    expect(alice!.display_name).toBe('Alice E2E');
    expect(alice!.primary_venture_id).toBe(registeredVentureId);
    expect(bob).not.toBeNull();
    expect(bob!.display_name).toBe('Bob E2E');
  });

  // -----------------------------------------------------------------------
  // Verify monthly scores were computed
  // -----------------------------------------------------------------------

  it('should have computed monthly engineer scores', async () => {
    const scores = await prisma.monthly_engineer_scores.findMany({
      where: { venture_id: registeredVentureId },
      orderBy: { rank: 'asc' },
    });

    expect(scores.length).toBe(2); // Alice and Bob

    // Both should have ranks
    expect(scores[0].rank).toBe(1);
    expect(scores[1].rank).toBe(2);

    // Both should have composite scores
    expect(scores[0].composite_score).not.toBeNull();
    expect(scores[1].composite_score).not.toBeNull();

    // Alice has 2 PRs, Bob has 1 — throughput should differ
    const aliceScore = scores.find((s) => s.pr_throughput === 2);
    const bobScore = scores.find((s) => s.pr_throughput === 1);
    expect(aliceScore).toBeDefined();
    expect(bobScore).toBeDefined();
  });

  it('should have computed monthly venture scores', async () => {
    const ventureScores = await prisma.monthly_venture_scores.findMany({
      where: { venture_id: registeredVentureId },
    });

    expect(ventureScores.length).toBe(1);
    expect(ventureScores[0].engineer_count).toBe(2);
    expect(ventureScores[0].pr_throughput).toBe(3); // 2 Alice + 1 Bob
    expect(ventureScores[0].deployment_count).toBe(4); // 2 deploys * 2 engineers (attributed by repo)
    expect(ventureScores[0].repo_count).toBe(1); // 1 active repo
    expect(ventureScores[0].avg_coding_time_hrs).not.toBeNull();
    expect(ventureScores[0].avg_cycle_time_hrs).not.toBeNull();
    expect(ventureScores[0].avg_lead_time_hrs).not.toBeNull();
  });

  // -----------------------------------------------------------------------
  // Re-ingest (idempotency) — verify no duplicates
  // -----------------------------------------------------------------------

  it('POST /api/ingest — re-sync should update data, not duplicate', async () => {
    const ingestApp = await createAppWithVentureGuard(registeredVentureId);

    const now = new Date();
    const scoringMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    // Re-ingest the same PRs with updated data (PR #1 has different additions)
    const response = await request(ingestApp.getHttpServer())
      .post('/api/ingest')
      .send({
        venture_slug: registeredSlug,
        synced_at: now.toISOString(),
        triggered_by: 'e2e-test-resync',
        repos: [
          {
            github_owner: testGithubOrg,
            github_repo: 'core-service',
            repo_url: `https://github.com/${testGithubOrg}/core-service`,
          },
        ],
        engineers: [
          { github_username: 'e2e-alice', display_name: 'Alice Updated' },
        ],
        pr_metrics: [
          {
            repo: `${testGithubOrg}/core-service`,
            github_pr_number: 1,
            author_github_username: 'e2e-alice',
            first_commit_at: `${scoringMonth}-01T10:00:00Z`,
            pr_created_at: `${scoringMonth}-02T14:00:00Z`,
            pr_merged_at: `${scoringMonth}-03T09:00:00Z`,
            coding_time_hrs: 28.0,
            cycle_time_hrs: 19.0,
            lead_time_hrs: 47.0,
            additions: 200, // Updated from 150
            deletions: 40, // Updated from 30
          },
        ],
        deployments: [],
      })
      .expect(201);

    expect(response.body.status).toBe('completed');
    expect(response.body.pr_count).toBe(1);

    // Verify PR #1 was updated, not duplicated
    const prMetrics = await prisma.pr_metrics.findMany({
      where: { repo: { venture_id: registeredVentureId } },
    });
    // Should still be 3 PRs (not 4)
    expect(prMetrics.length).toBe(3);

    // Verify PR #1 has updated additions
    const pr1 = prMetrics.find((p) => p.github_pr_number === 1);
    expect(pr1).toBeDefined();
    expect(pr1!.additions).toBe(200);
    expect(pr1!.deletions).toBe(40);

    // Verify engineer name was updated
    const alice = await prisma.engineers.findUnique({
      where: { github_username: 'e2e-alice' },
    });
    expect(alice!.display_name).toBe('Alice Updated');

    // Should have 2 sync runs now
    const syncRuns = await prisma.sync_runs.findMany({
      where: { venture_id: registeredVentureId },
    });
    expect(syncRuns.length).toBe(2);

    await ingestApp.close();
  });

  // -----------------------------------------------------------------------
  // Venture detail should now show data
  // -----------------------------------------------------------------------

  it('GET /api/ventures/:slug — should show repos and engineers after ingest', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/ventures/${registeredSlug}`)
      .expect(200);

    expect(response.body.repo_count).toBeGreaterThanOrEqual(1);
    expect(response.body.repos.length).toBeGreaterThanOrEqual(1);
    expect(response.body.engineers.length).toBeGreaterThanOrEqual(1);
    expect(response.body.monthly_scores.length).toBeGreaterThanOrEqual(1);
    expect(response.body.latest_scores).not.toBeNull();
  });

  // -----------------------------------------------------------------------
  // Helper: create a test app with ApiKeyGuard that injects venture
  // -----------------------------------------------------------------------

  async function createAppWithVentureGuard(
    ventureId: string,
  ): Promise<INestApplication<App>> {
    const moduleFixture = await Test.createTestingModule({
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

    const testApp = moduleFixture.createNestApplication();
    testApp.setGlobalPrefix('api');
    testApp.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await testApp.init();
    return testApp;
  }
});
