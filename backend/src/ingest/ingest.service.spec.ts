import { Test, TestingModule } from '@nestjs/testing';
import { IngestService } from './ingest.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ScoringService } from './scoring.service.js';
import type { IngestPayload } from '../common/types/index.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const VENTURE_ID = 'aaaaaaaa-1111-2222-3333-bbbbbbbbbbbb';
const SYNC_RUN_ID = 'cccccccc-4444-5555-6666-dddddddddddd';
const REPO_ID = 'eeeeeeee-7777-8888-9999-ffffffffffff';

function buildPayload(overrides: Partial<IngestPayload> = {}): IngestPayload {
  return {
    venture_slug: 'acme-corp',
    synced_at: '2025-06-01T00:00:00Z',
    triggered_by: 'ci',
    repos: [
      {
        github_owner: 'acme',
        github_repo: 'api',
        repo_url: 'https://github.com/acme/api',
      },
    ],
    engineers: [
      {
        github_username: 'alice',
        display_name: 'Alice A',
        avatar_url: 'https://avatar.test/alice.png',
      },
    ],
    pr_metrics: [
      {
        repo: 'acme/api',
        github_pr_number: 42,
        author_github_username: 'alice',
        pr_created_at: '2025-05-28T10:00:00Z',
        pr_merged_at: '2025-05-29T12:00:00Z',
        coding_time_hrs: 4.5,
        cycle_time_hrs: 26,
        lead_time_hrs: 30,
        additions: 150,
        deletions: 20,
      },
    ],
    deployments: [
      {
        repo: 'acme/api',
        deployed_at: '2025-05-29T14:00:00Z',
        release_tag: 'v1.2.0',
        deploy_type: 'release',
      },
    ],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Mock PrismaService
// ---------------------------------------------------------------------------

function createMockPrisma() {
  return {
    sync_runs: {
      create: jest.fn().mockResolvedValue({ id: SYNC_RUN_ID }),
      update: jest.fn().mockResolvedValue({}),
    },
    repos: {
      upsert: jest.fn().mockResolvedValue({ id: REPO_ID }),
      create: jest.fn().mockResolvedValue({ id: REPO_ID }),
    },
    engineers: {
      upsert: jest.fn().mockResolvedValue({}),
    },
    pr_metrics: {
      upsert: jest.fn().mockResolvedValue({}),
    },
    deployments: {
      create: jest.fn().mockResolvedValue({}),
    },
    ventures: {
      create: jest.fn().mockResolvedValue({
        id: VENTURE_ID,
        slug: 'acme-corp',
        api_key: 'lotl_test1234567890abcdefghijklmnopqr',
      }),
    },
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

const createMockScoring = () => ({
  computeAllScores: jest.fn().mockResolvedValue(undefined),
  computeMonthlyScores: jest.fn().mockResolvedValue(undefined),
  computeVentureScores: jest.fn().mockResolvedValue(undefined),
});

describe('IngestService', () => {
  let service: IngestService;
  let prisma: ReturnType<typeof createMockPrisma>;
  let scoring: ReturnType<typeof createMockScoring>;

  beforeEach(async () => {
    prisma = createMockPrisma();
    scoring = createMockScoring();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IngestService,
        { provide: PrismaService, useValue: prisma },
        { provide: ScoringService, useValue: scoring },
      ],
    }).compile();

    service = module.get<IngestService>(IngestService);
  });

  // -----------------------------------------------------------------------
  // processIngest — full flow
  // -----------------------------------------------------------------------

  describe('processIngest()', () => {
    it('should create a sync_run, upsert repos/engineers/PRs/deployments, and return completed result', async () => {
      const payload = buildPayload();
      const result = await service.processIngest(VENTURE_ID, payload);

      // sync_run created as running
      expect(prisma.sync_runs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            venture_id: VENTURE_ID,
            status: 'running',
            triggered_by: 'ci',
          }),
        }),
      );

      // repo upserted
      expect(prisma.repos.upsert).toHaveBeenCalledTimes(1);
      expect(prisma.repos.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            github_owner_github_repo: {
              github_owner: 'acme',
              github_repo: 'api',
            },
          },
          create: expect.objectContaining({
            venture_id: VENTURE_ID,
            github_owner: 'acme',
            github_repo: 'api',
            repo_url: 'https://github.com/acme/api',
            repo_name: 'acme/api',
          }),
        }),
      );

      // engineer upserted
      expect(prisma.engineers.upsert).toHaveBeenCalledTimes(1);
      expect(prisma.engineers.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { github_username: 'alice' },
          update: expect.objectContaining({
            display_name: 'Alice A',
            avatar_url: 'https://avatar.test/alice.png',
          }),
          create: expect.objectContaining({
            github_username: 'alice',
            display_name: 'Alice A',
            avatar_url: 'https://avatar.test/alice.png',
            primary_venture_id: VENTURE_ID,
          }),
        }),
      );

      // pr_metric upserted
      expect(prisma.pr_metrics.upsert).toHaveBeenCalledTimes(1);
      expect(prisma.pr_metrics.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            repo_id_github_pr_number: {
              repo_id: REPO_ID,
              github_pr_number: 42,
            },
          },
        }),
      );

      // deployment created
      expect(prisma.deployments.create).toHaveBeenCalledTimes(1);

      // sync_run updated to completed
      expect(prisma.sync_runs.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: SYNC_RUN_ID },
          data: expect.objectContaining({
            status: 'completed',
            pr_count: 1,
            deploy_count: 1,
          }),
        }),
      );

      // Scoring triggered
      expect(scoring.computeAllScores).toHaveBeenCalledWith(
        VENTURE_ID,
        expect.any(Date),
      );

      // Return value
      expect(result).toEqual({
        sync_run_id: SYNC_RUN_ID,
        status: 'completed',
        pr_count: 1,
        deploy_count: 1,
        scores_computed: true,
      });
    });

    // ----- Upsert repos -------------------------------------------------

    it('should create new repos and skip existing ones (upsert update is no-op)', async () => {
      const payload = buildPayload({
        repos: [
          {
            github_owner: 'acme',
            github_repo: 'api',
            repo_url: 'https://github.com/acme/api',
          },
          {
            github_owner: 'acme',
            github_repo: 'web',
            repo_url: 'https://github.com/acme/web',
          },
        ],
      });

      await service.processIngest(VENTURE_ID, payload);

      expect(prisma.repos.upsert).toHaveBeenCalledTimes(2);

      // First call
      expect(prisma.repos.upsert).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          update: {},
          create: expect.objectContaining({ github_repo: 'api' }),
        }),
      );
      // Second call
      expect(prisma.repos.upsert).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          update: {},
          create: expect.objectContaining({ github_repo: 'web' }),
        }),
      );
    });

    // ----- Upsert engineers -----------------------------------------------

    it('should create new engineers and update display_name/avatar_url of existing', async () => {
      const payload = buildPayload({
        engineers: [
          {
            github_username: 'alice',
            display_name: 'Alice Updated',
            avatar_url: 'https://avatar.test/alice-v2.png',
          },
          {
            github_username: 'bob',
          },
        ],
      });

      await service.processIngest(VENTURE_ID, payload);

      expect(prisma.engineers.upsert).toHaveBeenCalledTimes(2);

      // Alice — existing engineer gets updated display_name/avatar_url
      expect(prisma.engineers.upsert).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          where: { github_username: 'alice' },
          update: {
            display_name: 'Alice Updated',
            avatar_url: 'https://avatar.test/alice-v2.png',
          },
        }),
      );

      // Bob — new engineer with no optional fields
      expect(prisma.engineers.upsert).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          where: { github_username: 'bob' },
          create: expect.objectContaining({
            github_username: 'bob',
            display_name: null,
            avatar_url: null,
            primary_venture_id: VENTURE_ID,
          }),
        }),
      );
    });

    // ----- Upsert PR metrics -----------------------------------------------

    it('should upsert PR metrics using (repo_id, github_pr_number) unique constraint', async () => {
      const payload = buildPayload({
        pr_metrics: [
          {
            repo: 'acme/api',
            github_pr_number: 42,
            author_github_username: 'alice',
            pr_created_at: '2025-05-28T10:00:00Z',
          },
          {
            repo: 'acme/api',
            github_pr_number: 43,
            author_github_username: 'bob',
            pr_created_at: '2025-05-29T09:00:00Z',
            additions: 10,
            deletions: 5,
          },
        ],
      });

      await service.processIngest(VENTURE_ID, payload);

      expect(prisma.pr_metrics.upsert).toHaveBeenCalledTimes(2);

      expect(prisma.pr_metrics.upsert).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          where: {
            repo_id_github_pr_number: {
              repo_id: REPO_ID,
              github_pr_number: 42,
            },
          },
        }),
      );

      expect(prisma.pr_metrics.upsert).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          where: {
            repo_id_github_pr_number: {
              repo_id: REPO_ID,
              github_pr_number: 43,
            },
          },
        }),
      );
    });

    // ----- Insert deployments -----------------------------------------------

    it('should insert new deployment records', async () => {
      const payload = buildPayload({
        deployments: [
          {
            repo: 'acme/api',
            deployed_at: '2025-05-29T14:00:00Z',
            release_tag: 'v1.2.0',
            deploy_type: 'release',
          },
          {
            repo: 'acme/api',
            deployed_at: '2025-05-30T10:00:00Z',
          },
        ],
      });

      await service.processIngest(VENTURE_ID, payload);

      expect(prisma.deployments.create).toHaveBeenCalledTimes(2);

      expect(prisma.deployments.create).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          data: expect.objectContaining({
            repo_id: REPO_ID,
            sync_run_id: SYNC_RUN_ID,
            release_tag: 'v1.2.0',
            deploy_type: 'release',
          }),
        }),
      );

      // Second deployment has no release_tag, defaults deploy_type to 'release'
      expect(prisma.deployments.create).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          data: expect.objectContaining({
            repo_id: REPO_ID,
            sync_run_id: SYNC_RUN_ID,
            release_tag: null,
            deploy_type: 'release',
          }),
        }),
      );
    });

    // ----- Sync run lifecycle -----------------------------------------------

    it('should create sync_run as running and update to completed with counts', async () => {
      const payload = buildPayload();
      await service.processIngest(VENTURE_ID, payload);

      expect(prisma.sync_runs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'running' }),
        }),
      );

      expect(prisma.sync_runs.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: SYNC_RUN_ID },
          data: expect.objectContaining({
            status: 'completed',
            pr_count: 1,
            deploy_count: 1,
          }),
        }),
      );
    });

    it('should mark sync_run as failed with error_message on error', async () => {
      prisma.repos.upsert.mockRejectedValueOnce(
        new Error('DB connection lost'),
      );

      await expect(
        service.processIngest(VENTURE_ID, buildPayload()),
      ).rejects.toThrow('DB connection lost');

      expect(prisma.sync_runs.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: SYNC_RUN_ID },
          data: expect.objectContaining({
            status: 'failed',
            error_message: 'DB connection lost',
          }),
        }),
      );
    });

    // ----- Idempotency -------------------------------------------------------

    it('should be idempotent — re-ingesting same data does not create duplicates (uses upserts)', async () => {
      const payload = buildPayload();

      // First ingest
      await service.processIngest(VENTURE_ID, payload);
      // Second ingest
      await service.processIngest(VENTURE_ID, payload);

      // Each call upsets once per item — 2 calls total for 1 repo
      expect(prisma.repos.upsert).toHaveBeenCalledTimes(2);
      // Each call upserts once per engineer — 2 calls total
      expect(prisma.engineers.upsert).toHaveBeenCalledTimes(2);
      // Each call upserts once per PR — 2 calls total
      expect(prisma.pr_metrics.upsert).toHaveBeenCalledTimes(2);
    });

    // ----- Edge cases -------------------------------------------------------

    it('should handle empty arrays gracefully', async () => {
      const payload = buildPayload({
        repos: [],
        engineers: [],
        pr_metrics: [],
        deployments: [],
      });

      const result = await service.processIngest(VENTURE_ID, payload);

      expect(prisma.repos.upsert).not.toHaveBeenCalled();
      expect(prisma.engineers.upsert).not.toHaveBeenCalled();
      expect(prisma.pr_metrics.upsert).not.toHaveBeenCalled();
      expect(prisma.deployments.create).not.toHaveBeenCalled();
      expect(result.pr_count).toBe(0);
      expect(result.deploy_count).toBe(0);
    });

    it('should trigger scoring after successful ingest', async () => {
      const payload = buildPayload();
      const result = await service.processIngest(VENTURE_ID, payload);

      expect(scoring.computeAllScores).toHaveBeenCalledTimes(1);
      expect(scoring.computeAllScores).toHaveBeenCalledWith(
        VENTURE_ID,
        new Date(payload.synced_at),
      );
      expect(result.scores_computed).toBe(true);
    });

    it('should return scores_computed=false when scoring fails (best-effort)', async () => {
      scoring.computeAllScores.mockRejectedValueOnce(
        new Error('Scoring blew up'),
      );
      const payload = buildPayload();
      const result = await service.processIngest(VENTURE_ID, payload);

      // Ingest still succeeds
      expect(result.status).toBe('completed');
      expect(result.scores_computed).toBe(false);
    });

    it('should skip PR metrics and deployments whose repo is not in the payload', async () => {
      const payload = buildPayload({
        repos: [
          {
            github_owner: 'acme',
            github_repo: 'api',
            repo_url: 'https://github.com/acme/api',
          },
        ],
        pr_metrics: [
          {
            repo: 'acme/api',
            github_pr_number: 1,
            author_github_username: 'alice',
            pr_created_at: '2025-05-28T10:00:00Z',
          },
          {
            // This repo was not in the repos array
            repo: 'acme/unknown',
            github_pr_number: 99,
            author_github_username: 'bob',
            pr_created_at: '2025-05-28T10:00:00Z',
          },
        ],
        deployments: [
          {
            repo: 'acme/unknown',
            deployed_at: '2025-05-29T14:00:00Z',
          },
        ],
      });

      await service.processIngest(VENTURE_ID, payload);

      // Only the PR for acme/api should be upserted
      expect(prisma.pr_metrics.upsert).toHaveBeenCalledTimes(1);
      // No deployments should be created (repo not found)
      expect(prisma.deployments.create).not.toHaveBeenCalled();
    });
  });

  // -----------------------------------------------------------------------
  // registerVenture
  // -----------------------------------------------------------------------

  describe('registerVenture()', () => {
    it('should create a venture and repos, returning venture_id, slug, api_key, repos_created', async () => {
      const result = await service.registerVenture({
        name: 'Acme Corp',
        github_org: 'acme',
        repos: [
          {
            github_owner: 'acme',
            github_repo: 'api',
            repo_url: 'https://github.com/acme/api',
          },
          {
            github_owner: 'acme',
            github_repo: 'web',
            repo_url: 'https://github.com/acme/web',
          },
        ],
      });

      expect(prisma.ventures.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'Acme Corp',
            slug: 'acme-corp',
            github_org: 'acme',
          }),
        }),
      );

      expect(prisma.repos.create).toHaveBeenCalledTimes(2);
      expect(result.venture_id).toBe(VENTURE_ID);
      expect(result.slug).toBe('acme-corp');
      expect(result.repos_created).toBe(2);
      expect(result.api_key).toBeDefined();
    });
  });
});
