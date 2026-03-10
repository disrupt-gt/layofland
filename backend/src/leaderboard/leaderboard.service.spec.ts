import { Test, TestingModule } from '@nestjs/testing';
import { LeaderboardService } from './leaderboard.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const mockPrisma = {
  monthly_engineer_scores: {
    findMany: jest.fn(),
  },
};

describe('LeaderboardService', () => {
  let service: LeaderboardService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeaderboardService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<LeaderboardService>(LeaderboardService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getLeaderboard', () => {
    const baseScore = {
      id: 'score-1',
      engineer_id: 'eng-1',
      venture_id: 'ven-1',
      scoring_month: new Date('2026-02-01'),
      avg_coding_time_hrs: 4.5,
      avg_cycle_time_hrs: 12.3,
      avg_lead_time_hrs: 24.1,
      pr_throughput: 8,
      deployment_count: 3,
      composite_score: 82.5,
      rank: 1,
      prev_rank: 3,
      engineer: {
        id: 'eng-1',
        github_username: 'jdoe',
        display_name: 'Jane Doe',
        avatar_url: 'https://github.com/jdoe.png',
        is_excluded: false,
      },
      venture: {
        id: 'ven-1',
        name: 'Acme Corp',
        slug: 'acme-corp',
      },
    };

    it('should return ranked engineers for a given month', async () => {
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue([
        baseScore,
      ]);

      const result = await service.getLeaderboard({ month: '2026-02' });

      expect(mockPrisma.monthly_engineer_scores.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            scoring_month: new Date('2026-02-01'),
          }),
          orderBy: { rank: 'asc' },
        }),
      );
      expect(result).toHaveLength(1);
      expect(result[0].rank).toBe(1);
      expect(result[0].engineer.github_username).toBe('jdoe');
    });

    it('should compute rank_change as prev_rank - rank', async () => {
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue([
        baseScore,
      ]);

      const result = await service.getLeaderboard({ month: '2026-02' });

      expect(result[0].rank_change).toBe(2); // prev_rank(3) - rank(1) = 2 (improved)
    });

    it('should return rank_change as null when prev_rank is null', async () => {
      const scoreNoPrev = { ...baseScore, prev_rank: null };
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue([
        scoreNoPrev,
      ]);

      const result = await service.getLeaderboard({ month: '2026-02' });

      expect(result[0].rank_change).toBeNull();
    });

    it('should filter by venture_slug when provided', async () => {
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue([
        baseScore,
      ]);

      await service.getLeaderboard({
        month: '2026-02',
        venture_slug: 'acme-corp',
      });

      expect(mockPrisma.monthly_engineer_scores.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            venture: { slug: 'acme-corp' },
          }),
        }),
      );
    });

    it('should default month to current month when not provided', async () => {
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue([]);

      const now = new Date();
      const expectedMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      await service.getLeaderboard({});

      expect(mockPrisma.monthly_engineer_scores.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            scoring_month: expectedMonth,
          }),
        }),
      );
    });

    it('should exclude engineers with is_excluded = true', async () => {
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue([
        baseScore,
      ]);

      await service.getLeaderboard({ month: '2026-02' });

      expect(mockPrisma.monthly_engineer_scores.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            engineer: { is_excluded: false },
          }),
        }),
      );
    });

    it('should include engineer info and venture info in response', async () => {
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue([
        baseScore,
      ]);

      const result = await service.getLeaderboard({ month: '2026-02' });

      expect(result[0].engineer).toEqual({
        id: 'eng-1',
        github_username: 'jdoe',
        display_name: 'Jane Doe',
        avatar_url: 'https://github.com/jdoe.png',
        is_excluded: false,
      });
      expect(result[0].venture_name).toBe('Acme Corp');
      expect(result[0].venture_slug).toBe('acme-corp');
    });

    it('should include all 5 metrics and composite_score', async () => {
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue([
        baseScore,
      ]);

      const result = await service.getLeaderboard({ month: '2026-02' });

      expect(result[0].avg_coding_time_hrs).toBe(4.5);
      expect(result[0].avg_cycle_time_hrs).toBe(12.3);
      expect(result[0].avg_lead_time_hrs).toBe(24.1);
      expect(result[0].pr_throughput).toBe(8);
      expect(result[0].deployment_count).toBe(3);
      expect(result[0].composite_score).toBe(82.5);
    });

    it('should order results by rank ASC', async () => {
      const score2 = {
        ...baseScore,
        id: 'score-2',
        rank: 2,
        prev_rank: 1,
        engineer: {
          ...baseScore.engineer,
          id: 'eng-2',
          github_username: 'asmith',
        },
      };
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue([
        baseScore,
        score2,
      ]);

      const result = await service.getLeaderboard({ month: '2026-02' });

      expect(result[0].rank).toBe(1);
      expect(result[1].rank).toBe(2);
    });
  });
});
