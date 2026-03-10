import { Test, TestingModule } from '@nestjs/testing';
import { ScoringService } from './scoring.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Shorthand to build a mock PR metric row returned by Prisma. */
function makePr(
  overrides: Partial<{
    id: string;
    repo_id: string;
    author_github_username: string;
    coding_time_hrs: number | null;
    cycle_time_hrs: number | null;
    lead_time_hrs: number | null;
    pr_merged_at: Date | null;
  }>,
) {
  return {
    id: overrides.id ?? 'pr-1',
    repo_id: overrides.repo_id ?? 'repo-1',
    author_github_username: overrides.author_github_username ?? 'alice',
    coding_time_hrs:
      'coding_time_hrs' in overrides ? overrides.coding_time_hrs : 4,
    cycle_time_hrs:
      'cycle_time_hrs' in overrides ? overrides.cycle_time_hrs : 8,
    lead_time_hrs: 'lead_time_hrs' in overrides ? overrides.lead_time_hrs : 12,
    pr_merged_at: overrides.pr_merged_at ?? new Date('2026-02-15'),
  };
}

/** Shorthand to build a mock deployment row. */
function makeDeployment(
  overrides: Partial<{
    id: string;
    repo_id: string;
    deployed_at: Date;
  }>,
) {
  return {
    id: overrides.id ?? 'dep-1',
    repo_id: overrides.repo_id ?? 'repo-1',
    deployed_at: overrides.deployed_at ?? new Date('2026-02-20'),
  };
}

/** Shorthand to build a mock engineer row. */
function makeEngineer(
  overrides: Partial<{
    id: string;
    github_username: string;
    is_excluded: boolean;
    primary_venture_id: string | null;
  }>,
) {
  return {
    id: overrides.id ?? 'eng-1',
    github_username: overrides.github_username ?? 'alice',
    is_excluded: overrides.is_excluded ?? false,
    primary_venture_id: overrides.primary_venture_id ?? 'venture-1',
  };
}

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('ScoringService', () => {
  let service: ScoringService;
  let prisma: {
    pr_metrics: { findMany: jest.Mock };
    deployments: { findMany: jest.Mock };
    engineers: { findMany: jest.Mock };
    repos: { findMany: jest.Mock };
    monthly_engineer_scores: {
      upsert: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
    };
    monthly_venture_scores: { upsert: jest.Mock };
  };

  const VENTURE_ID = 'venture-1';
  const SCORING_MONTH = new Date('2026-02-15'); // mid-month; service should normalise to 2026-02-01

  beforeEach(async () => {
    prisma = {
      pr_metrics: { findMany: jest.fn().mockResolvedValue([]) },
      deployments: { findMany: jest.fn().mockResolvedValue([]) },
      engineers: { findMany: jest.fn().mockResolvedValue([]) },
      repos: { findMany: jest.fn().mockResolvedValue([]) },
      monthly_engineer_scores: {
        upsert: jest.fn().mockResolvedValue({}),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      monthly_venture_scores: { upsert: jest.fn().mockResolvedValue({}) },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [ScoringService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<ScoringService>(ScoringService);
  });

  // -----------------------------------------------------------------------
  // computePercentile helper
  // -----------------------------------------------------------------------

  describe('computePercentile', () => {
    it('returns 50 for a single value', () => {
      expect(service.computePercentile([10], 10)).toBe(50);
    });

    it('returns 0-ish for the smallest value', () => {
      // values = [1,2,3,4,5], value = 1
      // below = 0, equal = 1, total = 5 => (0 + 0.5) / 5 * 100 = 10
      expect(service.computePercentile([1, 2, 3, 4, 5], 1)).toBe(10);
    });

    it('returns 90 for the largest of five values', () => {
      // values = [1,2,3,4,5], value = 5
      // below = 4, equal = 1, total = 5 => (4 + 0.5) / 5 * 100 = 90
      expect(service.computePercentile([1, 2, 3, 4, 5], 5)).toBe(90);
    });

    it('handles ties correctly', () => {
      // values = [1,1,1], value = 1 => (0 + 1.5) / 3 * 100 = 50
      expect(service.computePercentile([1, 1, 1], 1)).toBe(50);
    });

    it('handles two distinct values', () => {
      // values = [10, 20], value = 10 => (0 + 0.5) / 2 * 100 = 25
      expect(service.computePercentile([10, 20], 10)).toBe(25);
      // value = 20 => (1 + 0.5) / 2 * 100 = 75
      expect(service.computePercentile([10, 20], 20)).toBe(75);
    });
  });

  // -----------------------------------------------------------------------
  // computeMonthlyScores — multiple engineers
  // -----------------------------------------------------------------------

  describe('computeMonthlyScores with multiple engineers', () => {
    beforeEach(() => {
      // Two repos belonging to this venture
      prisma.repos.findMany.mockResolvedValue([
        { id: 'repo-1', venture_id: VENTURE_ID },
        { id: 'repo-2', venture_id: VENTURE_ID },
      ]);

      // Engineers
      prisma.engineers.findMany.mockResolvedValue([
        makeEngineer({
          id: 'eng-alice',
          github_username: 'alice',
          is_excluded: false,
        }),
        makeEngineer({
          id: 'eng-bob',
          github_username: 'bob',
          is_excluded: false,
        }),
        makeEngineer({
          id: 'eng-carol',
          github_username: 'carol',
          is_excluded: false,
        }),
      ]);

      // Alice: fast coder (low times), 4 merged PRs
      // Bob:   medium, 2 merged PRs
      // Carol: slow coder (high times), 1 merged PR
      prisma.pr_metrics.findMany.mockResolvedValue([
        // Alice — 4 PRs, repo-1 & repo-2
        makePr({
          id: 'pr-a1',
          repo_id: 'repo-1',
          author_github_username: 'alice',
          coding_time_hrs: 2,
          cycle_time_hrs: 4,
          lead_time_hrs: 6,
        }),
        makePr({
          id: 'pr-a2',
          repo_id: 'repo-1',
          author_github_username: 'alice',
          coding_time_hrs: 4,
          cycle_time_hrs: 6,
          lead_time_hrs: 8,
        }),
        makePr({
          id: 'pr-a3',
          repo_id: 'repo-2',
          author_github_username: 'alice',
          coding_time_hrs: 2,
          cycle_time_hrs: 4,
          lead_time_hrs: 6,
        }),
        makePr({
          id: 'pr-a4',
          repo_id: 'repo-2',
          author_github_username: 'alice',
          coding_time_hrs: 4,
          cycle_time_hrs: 6,
          lead_time_hrs: 8,
        }),
        // Bob — 2 PRs, repo-1 only
        makePr({
          id: 'pr-b1',
          repo_id: 'repo-1',
          author_github_username: 'bob',
          coding_time_hrs: 8,
          cycle_time_hrs: 12,
          lead_time_hrs: 18,
        }),
        makePr({
          id: 'pr-b2',
          repo_id: 'repo-1',
          author_github_username: 'bob',
          coding_time_hrs: 10,
          cycle_time_hrs: 14,
          lead_time_hrs: 20,
        }),
        // Carol — 1 PR, repo-2
        makePr({
          id: 'pr-c1',
          repo_id: 'repo-2',
          author_github_username: 'carol',
          coding_time_hrs: 20,
          cycle_time_hrs: 30,
          lead_time_hrs: 40,
        }),
      ]);

      // Deployments: 3 in repo-1, 2 in repo-2
      prisma.deployments.findMany.mockResolvedValue([
        makeDeployment({ id: 'dep-1', repo_id: 'repo-1' }),
        makeDeployment({ id: 'dep-2', repo_id: 'repo-1' }),
        makeDeployment({ id: 'dep-3', repo_id: 'repo-1' }),
        makeDeployment({ id: 'dep-4', repo_id: 'repo-2' }),
        makeDeployment({ id: 'dep-5', repo_id: 'repo-2' }),
      ]);

      // No previous month scores
      prisma.monthly_engineer_scores.findMany.mockResolvedValue([]);
    });

    it('upserts scores for every active non-excluded engineer', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);
      expect(prisma.monthly_engineer_scores.upsert).toHaveBeenCalledTimes(3);
    });

    it('assigns rank 1 to the engineer with the highest composite score', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);

      // Gather all upsert calls and extract data payloads
      const upsertCalls = prisma.monthly_engineer_scores.upsert.mock.calls.map(
        (c: unknown[]) => (c[0] as { create: Record<string, unknown> }).create,
      );

      // Sort by rank ascending
      upsertCalls.sort(
        (a: Record<string, unknown>, b: Record<string, unknown>) =>
          (a.rank as number) - (b.rank as number),
      );

      // Alice should rank #1:
      //   - lowest avg times (coding=3, cycle=5, lead=7)  -> HIGH percentiles for (100-pctl)
      //   - highest PR throughput (4)                      -> highest pctl_pr_throughput
      //   - most deployment repos (repo-1 & repo-2 => 5)  -> highest pctl_deployment_count
      expect(upsertCalls[0].engineer_id).toBe('eng-alice');
      expect(upsertCalls[0].rank).toBe(1);

      // Carol should rank last (#3):
      //   - highest times, lowest throughput, fewest deployments
      expect(upsertCalls[2].engineer_id).toBe('eng-carol');
      expect(upsertCalls[2].rank).toBe(3);
    });

    it('computes correct raw metrics for Alice', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);

      const upsertCalls = prisma.monthly_engineer_scores.upsert.mock.calls.map(
        (c: unknown[]) => (c[0] as { create: Record<string, unknown> }).create,
      );

      const aliceScore = upsertCalls.find(
        (s: Record<string, unknown>) => s.engineer_id === 'eng-alice',
      ) as Record<string, unknown>;

      // avg coding = (2+4+2+4)/4 = 3
      expect(Number(aliceScore.avg_coding_time_hrs)).toBeCloseTo(3, 2);
      // avg cycle = (4+6+4+6)/4 = 5
      expect(Number(aliceScore.avg_cycle_time_hrs)).toBeCloseTo(5, 2);
      // avg lead = (6+8+6+8)/4 = 7
      expect(Number(aliceScore.avg_lead_time_hrs)).toBeCloseTo(7, 2);
      // pr_throughput = 4
      expect(aliceScore.pr_throughput).toBe(4);
      // deployment_count: Alice has PRs in repo-1 (3 deploys) and repo-2 (2 deploys) => 5
      expect(aliceScore.deployment_count).toBe(5);
    });

    it('computes correct raw metrics for Bob', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);

      const upsertCalls = prisma.monthly_engineer_scores.upsert.mock.calls.map(
        (c: unknown[]) => (c[0] as { create: Record<string, unknown> }).create,
      );

      const bobScore = upsertCalls.find(
        (s: Record<string, unknown>) => s.engineer_id === 'eng-bob',
      ) as Record<string, unknown>;

      // avg coding = (8+10)/2 = 9
      expect(Number(bobScore.avg_coding_time_hrs)).toBeCloseTo(9, 2);
      // avg cycle = (12+14)/2 = 13
      expect(Number(bobScore.avg_cycle_time_hrs)).toBeCloseTo(13, 2);
      // avg lead = (18+20)/2 = 19
      expect(Number(bobScore.avg_lead_time_hrs)).toBeCloseTo(19, 2);
      // pr_throughput = 2
      expect(bobScore.pr_throughput).toBe(2);
      // deployment_count: Bob has PRs in repo-1 only (3 deploys) => 3
      expect(bobScore.deployment_count).toBe(3);
    });

    it('produces composite scores that decrease from rank 1 to rank 3', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);

      const upsertCalls = prisma.monthly_engineer_scores.upsert.mock.calls.map(
        (c: unknown[]) => (c[0] as { create: Record<string, unknown> }).create,
      );

      upsertCalls.sort(
        (a: Record<string, unknown>, b: Record<string, unknown>) =>
          (a.rank as number) - (b.rank as number),
      );

      const score1 = Number(upsertCalls[0].composite_score);
      const score2 = Number(upsertCalls[1].composite_score);
      const score3 = Number(upsertCalls[2].composite_score);

      expect(score1).toBeGreaterThan(score2);
      expect(score2).toBeGreaterThan(score3);
    });

    it('uses the first day of month for scoring_month', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);

      const firstUpsert = prisma.monthly_engineer_scores.upsert.mock
        .calls[0][0] as {
        create: Record<string, unknown>;
      };
      const scoringMonth = firstUpsert.create.scoring_month as Date;
      expect(scoringMonth).toEqual(new Date('2026-02-01'));
    });
  });

  // -----------------------------------------------------------------------
  // computeMonthlyScores — single engineer
  // -----------------------------------------------------------------------

  describe('computeMonthlyScores with single engineer', () => {
    beforeEach(() => {
      prisma.repos.findMany.mockResolvedValue([
        { id: 'repo-1', venture_id: VENTURE_ID },
      ]);

      prisma.engineers.findMany.mockResolvedValue([
        makeEngineer({
          id: 'eng-solo',
          github_username: 'solo',
          is_excluded: false,
        }),
      ]);

      prisma.pr_metrics.findMany.mockResolvedValue([
        makePr({
          id: 'pr-s1',
          repo_id: 'repo-1',
          author_github_username: 'solo',
          coding_time_hrs: 10,
          cycle_time_hrs: 20,
          lead_time_hrs: 30,
        }),
      ]);

      prisma.deployments.findMany.mockResolvedValue([
        makeDeployment({ id: 'dep-s1', repo_id: 'repo-1' }),
      ]);

      prisma.monthly_engineer_scores.findMany.mockResolvedValue([]);
    });

    it('assigns rank 1 to the only engineer', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);

      expect(prisma.monthly_engineer_scores.upsert).toHaveBeenCalledTimes(1);
      const data = (
        prisma.monthly_engineer_scores.upsert.mock.calls[0][0] as {
          create: Record<string, unknown>;
        }
      ).create;
      expect(data.rank).toBe(1);
    });

    it('gives composite score of 50 for a solo engineer', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);

      const data = (
        prisma.monthly_engineer_scores.upsert.mock.calls[0][0] as {
          create: Record<string, unknown>;
        }
      ).create;
      // Single engineer => all percentiles = 50 => composite = 50
      expect(Number(data.composite_score)).toBeCloseTo(50, 2);
    });
  });

  // -----------------------------------------------------------------------
  // prev_rank tracking
  // -----------------------------------------------------------------------

  describe('prev_rank', () => {
    beforeEach(() => {
      prisma.repos.findMany.mockResolvedValue([
        { id: 'repo-1', venture_id: VENTURE_ID },
      ]);

      prisma.engineers.findMany.mockResolvedValue([
        makeEngineer({
          id: 'eng-alice',
          github_username: 'alice',
          is_excluded: false,
        }),
        makeEngineer({
          id: 'eng-bob',
          github_username: 'bob',
          is_excluded: false,
        }),
      ]);

      prisma.pr_metrics.findMany.mockResolvedValue([
        makePr({
          id: 'pr-a1',
          repo_id: 'repo-1',
          author_github_username: 'alice',
          coding_time_hrs: 2,
          cycle_time_hrs: 4,
          lead_time_hrs: 6,
        }),
        makePr({
          id: 'pr-b1',
          repo_id: 'repo-1',
          author_github_username: 'bob',
          coding_time_hrs: 8,
          cycle_time_hrs: 12,
          lead_time_hrs: 18,
        }),
      ]);

      prisma.deployments.findMany.mockResolvedValue([
        makeDeployment({ id: 'dep-1', repo_id: 'repo-1' }),
      ]);

      // Previous month: Alice was rank 2, Bob was rank 1
      prisma.monthly_engineer_scores.findMany.mockResolvedValue([
        { engineer_id: 'eng-alice', rank: 2 },
        { engineer_id: 'eng-bob', rank: 1 },
      ]);
    });

    it('carries forward previous month ranks', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);

      const upsertCalls = prisma.monthly_engineer_scores.upsert.mock.calls.map(
        (c: unknown[]) => (c[0] as { create: Record<string, unknown> }).create,
      );

      const aliceScore = upsertCalls.find(
        (s: Record<string, unknown>) => s.engineer_id === 'eng-alice',
      ) as Record<string, unknown>;
      const bobScore = upsertCalls.find(
        (s: Record<string, unknown>) => s.engineer_id === 'eng-bob',
      ) as Record<string, unknown>;

      expect(aliceScore.prev_rank).toBe(2);
      expect(bobScore.prev_rank).toBe(1);
    });
  });

  // -----------------------------------------------------------------------
  // Excluded engineers
  // -----------------------------------------------------------------------

  describe('excluded engineers', () => {
    beforeEach(() => {
      prisma.repos.findMany.mockResolvedValue([
        { id: 'repo-1', venture_id: VENTURE_ID },
      ]);

      prisma.engineers.findMany.mockResolvedValue([
        makeEngineer({
          id: 'eng-alice',
          github_username: 'alice',
          is_excluded: false,
        }),
        makeEngineer({
          id: 'eng-excluded',
          github_username: 'excluded',
          is_excluded: true,
        }),
      ]);

      prisma.pr_metrics.findMany.mockResolvedValue([
        makePr({
          id: 'pr-a1',
          repo_id: 'repo-1',
          author_github_username: 'alice',
          coding_time_hrs: 5,
          cycle_time_hrs: 10,
          lead_time_hrs: 15,
        }),
        makePr({
          id: 'pr-e1',
          repo_id: 'repo-1',
          author_github_username: 'excluded',
          coding_time_hrs: 1,
          cycle_time_hrs: 2,
          lead_time_hrs: 3,
        }),
      ]);

      prisma.deployments.findMany.mockResolvedValue([]);
      prisma.monthly_engineer_scores.findMany.mockResolvedValue([]);
    });

    it('does not score excluded engineers', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);

      expect(prisma.monthly_engineer_scores.upsert).toHaveBeenCalledTimes(1);
      const data = (
        prisma.monthly_engineer_scores.upsert.mock.calls[0][0] as {
          create: Record<string, unknown>;
        }
      ).create;
      expect(data.engineer_id).toBe('eng-alice');
    });

    it('does not include excluded engineers in percentile computation', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);

      const data = (
        prisma.monthly_engineer_scores.upsert.mock.calls[0][0] as {
          create: Record<string, unknown>;
        }
      ).create;
      // Alice is the sole non-excluded engineer => percentile 50 => composite 50
      expect(Number(data.composite_score)).toBeCloseTo(50, 2);
    });
  });

  // -----------------------------------------------------------------------
  // Engineer with 0 PRs
  // -----------------------------------------------------------------------

  describe('engineer with 0 PRs', () => {
    beforeEach(() => {
      prisma.repos.findMany.mockResolvedValue([
        { id: 'repo-1', venture_id: VENTURE_ID },
      ]);

      prisma.engineers.findMany.mockResolvedValue([
        makeEngineer({
          id: 'eng-alice',
          github_username: 'alice',
          is_excluded: false,
        }),
        makeEngineer({
          id: 'eng-idle',
          github_username: 'idle',
          is_excluded: false,
        }),
      ]);

      // Only Alice has PRs this month
      prisma.pr_metrics.findMany.mockResolvedValue([
        makePr({
          id: 'pr-a1',
          repo_id: 'repo-1',
          author_github_username: 'alice',
          coding_time_hrs: 5,
          cycle_time_hrs: 10,
          lead_time_hrs: 15,
        }),
      ]);

      prisma.deployments.findMany.mockResolvedValue([]);
      prisma.monthly_engineer_scores.findMany.mockResolvedValue([]);
    });

    it('only scores engineers who had activity that month', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);

      // Only Alice should be scored; "idle" engineer has 0 PRs and is skipped
      expect(prisma.monthly_engineer_scores.upsert).toHaveBeenCalledTimes(1);
      const data = (
        prisma.monthly_engineer_scores.upsert.mock.calls[0][0] as {
          create: Record<string, unknown>;
        }
      ).create;
      expect(data.engineer_id).toBe('eng-alice');
    });
  });

  // -----------------------------------------------------------------------
  // No activity at all
  // -----------------------------------------------------------------------

  describe('no activity in the month', () => {
    beforeEach(() => {
      prisma.repos.findMany.mockResolvedValue([
        { id: 'repo-1', venture_id: VENTURE_ID },
      ]);
      prisma.engineers.findMany.mockResolvedValue([
        makeEngineer({
          id: 'eng-alice',
          github_username: 'alice',
          is_excluded: false,
        }),
      ]);
      prisma.pr_metrics.findMany.mockResolvedValue([]);
      prisma.deployments.findMany.mockResolvedValue([]);
      prisma.monthly_engineer_scores.findMany.mockResolvedValue([]);
    });

    it('does not upsert any scores', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);
      expect(prisma.monthly_engineer_scores.upsert).not.toHaveBeenCalled();
    });
  });

  // -----------------------------------------------------------------------
  // computeVentureScores
  // -----------------------------------------------------------------------

  describe('computeVentureScores', () => {
    beforeEach(() => {
      prisma.repos.findMany.mockResolvedValue([
        { id: 'repo-1', venture_id: VENTURE_ID },
        { id: 'repo-2', venture_id: VENTURE_ID },
      ]);

      // Engineer scores already written for this month
      prisma.monthly_engineer_scores.findMany.mockResolvedValue([
        {
          engineer_id: 'eng-alice',
          avg_coding_time_hrs: 3,
          avg_cycle_time_hrs: 5,
          avg_lead_time_hrs: 7,
          pr_throughput: 4,
          deployment_count: 5,
        },
        {
          engineer_id: 'eng-bob',
          avg_coding_time_hrs: 9,
          avg_cycle_time_hrs: 13,
          avg_lead_time_hrs: 19,
          pr_throughput: 2,
          deployment_count: 3,
        },
      ]);

      // Distinct active repos with PR activity — queried separately
      prisma.pr_metrics.findMany.mockResolvedValue([
        { repo_id: 'repo-1' },
        { repo_id: 'repo-2' },
      ]);
    });

    it('upserts a single venture score', async () => {
      await service.computeVentureScores(VENTURE_ID, SCORING_MONTH);
      expect(prisma.monthly_venture_scores.upsert).toHaveBeenCalledTimes(1);
    });

    it('computes correct aggregate metrics', async () => {
      await service.computeVentureScores(VENTURE_ID, SCORING_MONTH);

      const data = (
        prisma.monthly_venture_scores.upsert.mock.calls[0][0] as {
          create: Record<string, unknown>;
        }
      ).create;

      // avg_coding = (3 + 9) / 2 = 6
      expect(Number(data.avg_coding_time_hrs)).toBeCloseTo(6, 2);
      // avg_cycle = (5 + 13) / 2 = 9
      expect(Number(data.avg_cycle_time_hrs)).toBeCloseTo(9, 2);
      // avg_lead = (7 + 19) / 2 = 13
      expect(Number(data.avg_lead_time_hrs)).toBeCloseTo(13, 2);
      // sum pr_throughput = 4 + 2 = 6
      expect(data.pr_throughput).toBe(6);
      // sum deployment_count = 5 + 3 = 8
      expect(data.deployment_count).toBe(8);
      // engineer_count = 2
      expect(data.engineer_count).toBe(2);
    });

    it('counts active repos with PR activity', async () => {
      await service.computeVentureScores(VENTURE_ID, SCORING_MONTH);

      const data = (
        prisma.monthly_venture_scores.upsert.mock.calls[0][0] as {
          create: Record<string, unknown>;
        }
      ).create;

      // 2 distinct repos had PR activity
      expect(data.repo_count).toBe(2);
    });

    it('uses the first day of month for scoring_month', async () => {
      await service.computeVentureScores(VENTURE_ID, SCORING_MONTH);

      const upsertArg = prisma.monthly_venture_scores.upsert.mock
        .calls[0][0] as {
        create: Record<string, unknown>;
      };
      expect(upsertArg.create.scoring_month).toEqual(new Date('2026-02-01'));
    });
  });

  // -----------------------------------------------------------------------
  // computeAllScores
  // -----------------------------------------------------------------------

  describe('computeAllScores', () => {
    it('calls computeMonthlyScores then computeVentureScores', async () => {
      // Minimal setup for both methods
      prisma.repos.findMany.mockResolvedValue([]);
      prisma.engineers.findMany.mockResolvedValue([]);
      prisma.pr_metrics.findMany.mockResolvedValue([]);
      prisma.deployments.findMany.mockResolvedValue([]);
      prisma.monthly_engineer_scores.findMany.mockResolvedValue([]);

      const spyMonthly = jest.spyOn(service, 'computeMonthlyScores');
      const spyVenture = jest.spyOn(service, 'computeVentureScores');

      await service.computeAllScores(VENTURE_ID, SCORING_MONTH);

      expect(spyMonthly).toHaveBeenCalledWith(VENTURE_ID, SCORING_MONTH);
      expect(spyVenture).toHaveBeenCalledWith(VENTURE_ID, SCORING_MONTH);
    });
  });

  // -----------------------------------------------------------------------
  // PRs with null time fields
  // -----------------------------------------------------------------------

  describe('PRs with null time fields', () => {
    beforeEach(() => {
      prisma.repos.findMany.mockResolvedValue([
        { id: 'repo-1', venture_id: VENTURE_ID },
      ]);

      prisma.engineers.findMany.mockResolvedValue([
        makeEngineer({
          id: 'eng-alice',
          github_username: 'alice',
          is_excluded: false,
        }),
      ]);

      // 2 PRs: one with full metrics, one with all nulls
      prisma.pr_metrics.findMany.mockResolvedValue([
        makePr({
          id: 'pr-a1',
          repo_id: 'repo-1',
          author_github_username: 'alice',
          coding_time_hrs: 6,
          cycle_time_hrs: 12,
          lead_time_hrs: 18,
        }),
        makePr({
          id: 'pr-a2',
          repo_id: 'repo-1',
          author_github_username: 'alice',
          coding_time_hrs: null,
          cycle_time_hrs: null,
          lead_time_hrs: null,
        }),
      ]);

      prisma.deployments.findMany.mockResolvedValue([]);
      prisma.monthly_engineer_scores.findMany.mockResolvedValue([]);
    });

    it('averages only non-null time values', async () => {
      await service.computeMonthlyScores(VENTURE_ID, SCORING_MONTH);

      const data = (
        prisma.monthly_engineer_scores.upsert.mock.calls[0][0] as {
          create: Record<string, unknown>;
        }
      ).create;

      // Only pr-a1 has values, so avg = value itself
      expect(Number(data.avg_coding_time_hrs)).toBeCloseTo(6, 2);
      expect(Number(data.avg_cycle_time_hrs)).toBeCloseTo(12, 2);
      expect(Number(data.avg_lead_time_hrs)).toBeCloseTo(18, 2);
      // Both PRs count for throughput
      expect(data.pr_throughput).toBe(2);
    });
  });
});
