import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { EngineersService } from './engineers.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const mockPrisma = {
  engineers: {
    findUnique: jest.fn(),
  },
  monthly_engineer_scores: {
    findMany: jest.fn(),
  },
};

describe('EngineersService', () => {
  let service: EngineersService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EngineersService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<EngineersService>(EngineersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getProfile', () => {
    const mockEngineer = {
      id: 'eng-1',
      github_username: 'jdoe',
      display_name: 'Jane Doe',
      avatar_url: 'https://github.com/jdoe.png',
      primary_venture_id: 'ven-1',
      is_excluded: false,
      created_at: new Date('2025-01-15'),
      primary_venture: {
        name: 'Acme Corp',
        slug: 'acme-corp',
      },
    };

    const mockScores = [
      {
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
        venture: {
          id: 'ven-1',
          name: 'Acme Corp',
          slug: 'acme-corp',
        },
      },
      {
        id: 'score-2',
        engineer_id: 'eng-1',
        venture_id: 'ven-1',
        scoring_month: new Date('2026-01-01'),
        avg_coding_time_hrs: 5.0,
        avg_cycle_time_hrs: 14.0,
        avg_lead_time_hrs: 28.0,
        pr_throughput: 6,
        deployment_count: 2,
        composite_score: 75.0,
        rank: 3,
        prev_rank: null,
        venture: {
          id: 'ven-1',
          name: 'Acme Corp',
          slug: 'acme-corp',
        },
      },
      {
        id: 'score-3',
        engineer_id: 'eng-1',
        venture_id: 'ven-2',
        scoring_month: new Date('2026-02-01'),
        avg_coding_time_hrs: 3.0,
        avg_cycle_time_hrs: 10.0,
        avg_lead_time_hrs: 20.0,
        pr_throughput: 4,
        deployment_count: 1,
        composite_score: 70.0,
        rank: 2,
        prev_rank: 2,
        venture: {
          id: 'ven-2',
          name: 'Beta Inc',
          slug: 'beta-inc',
        },
      },
    ];

    it('should return engineer profile with monthly history', async () => {
      mockPrisma.engineers.findUnique.mockResolvedValue(mockEngineer);
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue(mockScores);

      const result = await service.getProfile('jdoe');

      expect(result.github_username).toBe('jdoe');
      expect(result.display_name).toBe('Jane Doe');
      expect(result.monthly_scores).toHaveLength(3);
    });

    it('should throw NotFoundException if engineer not found', async () => {
      mockPrisma.engineers.findUnique.mockResolvedValue(null);

      await expect(service.getProfile('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should include primary_venture info', async () => {
      mockPrisma.engineers.findUnique.mockResolvedValue(mockEngineer);
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue(mockScores);

      const result = await service.getProfile('jdoe');

      expect(result.primary_venture).toEqual({
        name: 'Acme Corp',
        slug: 'acme-corp',
      });
    });

    it('should order monthly_scores by scoring_month desc', async () => {
      mockPrisma.engineers.findUnique.mockResolvedValue(mockEngineer);
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue(mockScores);

      await service.getProfile('jdoe');

      expect(mockPrisma.monthly_engineer_scores.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { scoring_month: 'desc' },
        }),
      );
    });

    it('should group scores by venture into venture_breakdown', async () => {
      mockPrisma.engineers.findUnique.mockResolvedValue(mockEngineer);
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue(mockScores);

      const result = await service.getProfile('jdoe');

      expect(result.venture_breakdown).toHaveLength(2);

      const acmeBreakdown = result.venture_breakdown.find(
        (v) => v.venture_id === 'ven-1',
      );
      expect(acmeBreakdown).toBeDefined();
      expect(acmeBreakdown!.venture_name).toBe('Acme Corp');
      expect(acmeBreakdown!.venture_slug).toBe('acme-corp');
      expect(acmeBreakdown!.scores).toHaveLength(2);

      const betaBreakdown = result.venture_breakdown.find(
        (v) => v.venture_id === 'ven-2',
      );
      expect(betaBreakdown).toBeDefined();
      expect(betaBreakdown!.venture_name).toBe('Beta Inc');
      expect(betaBreakdown!.venture_slug).toBe('beta-inc');
      expect(betaBreakdown!.scores).toHaveLength(1);
    });

    it('should find engineer by github_username with primary_venture included', async () => {
      mockPrisma.engineers.findUnique.mockResolvedValue(mockEngineer);
      mockPrisma.monthly_engineer_scores.findMany.mockResolvedValue([]);

      await service.getProfile('jdoe');

      expect(mockPrisma.engineers.findUnique).toHaveBeenCalledWith({
        where: { github_username: 'jdoe' },
        include: { primary_venture: true },
      });
    });
  });
});
