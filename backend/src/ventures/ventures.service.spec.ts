import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { VenturesService } from './ventures.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

// ---------------------------------------------------------------------------
// Mock PrismaService
// ---------------------------------------------------------------------------

const mockPrisma = {
  ventures: {
    create: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
  },
};

describe('VenturesService', () => {
  let service: VenturesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VenturesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<VenturesService>(VenturesService);

    // Reset all mocks between tests
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // =========================================================================
  // create()
  // =========================================================================
  describe('create()', () => {
    it('should create a venture with generated slug and API key', async () => {
      const input = { name: 'Acme Corp', github_org: 'acme' };

      const createdVenture = {
        id: 'uuid-1',
        name: 'Acme Corp',
        slug: 'acme-corp',
        github_org: 'acme',
        api_key: 'lotl_abc123',
        created_at: new Date('2025-01-01'),
      };

      mockPrisma.ventures.create.mockResolvedValue(createdVenture);

      const result = await service.create(input);

      expect(mockPrisma.ventures.create).toHaveBeenCalledTimes(1);

      // Verify the create call received correct data shape
      const createArg = mockPrisma.ventures.create.mock.calls[0][0];
      expect(createArg.data.name).toBe('Acme Corp');
      expect(createArg.data.github_org).toBe('acme');
      expect(createArg.data.slug).toBe('acme-corp');
      expect(createArg.data.api_key).toMatch(/^lotl_/);

      // Verify return shape
      expect(result).toEqual(createdVenture);
    });

    it('should use provided slug instead of generating one', async () => {
      const input = {
        name: 'Acme Corp',
        github_org: 'acme',
        slug: 'custom-slug',
      };

      const createdVenture = {
        id: 'uuid-2',
        name: 'Acme Corp',
        slug: 'custom-slug',
        github_org: 'acme',
        api_key: 'lotl_xyz789',
        created_at: new Date('2025-01-01'),
      };

      mockPrisma.ventures.create.mockResolvedValue(createdVenture);

      await service.create(input);

      const createArg = mockPrisma.ventures.create.mock.calls[0][0];
      expect(createArg.data.slug).toBe('custom-slug');
    });

    it('should propagate Prisma unique constraint error for duplicate name', async () => {
      const input = { name: 'Acme Corp', github_org: 'acme' };

      const prismaError = new Error(
        'Unique constraint failed on the fields: (`name`)',
      );
      prismaError.name = 'PrismaClientKnownRequestError';
      (prismaError as Record<string, unknown>).code = 'P2002';

      mockPrisma.ventures.create.mockRejectedValue(prismaError);

      await expect(service.create(input)).rejects.toThrow();
    });
  });

  // =========================================================================
  // findAll()
  // =========================================================================
  describe('findAll()', () => {
    it('should return ventures with repo/engineer counts and latest scores', async () => {
      const ventures = [
        {
          id: 'uuid-1',
          name: 'Acme Corp',
          slug: 'acme-corp',
          github_org: 'acme',
          api_key: 'lotl_key1',
          created_at: new Date('2025-01-01'),
          _count: { repos: 3, engineers: 5 },
          monthly_venture_scores: [
            {
              id: 'score-1',
              venture_id: 'uuid-1',
              scoring_month: new Date('2025-06-01'),
              avg_coding_time_hrs: 4.5,
              avg_cycle_time_hrs: 24.0,
              avg_lead_time_hrs: 48.0,
              pr_throughput: 42,
              deployment_count: 10,
              engineer_count: 5,
              repo_count: 3,
            },
          ],
        },
        {
          id: 'uuid-2',
          name: 'Beta Inc',
          slug: 'beta-inc',
          github_org: 'beta',
          api_key: 'lotl_key2',
          created_at: new Date('2025-02-01'),
          _count: { repos: 1, engineers: 2 },
          monthly_venture_scores: [],
        },
      ];

      mockPrisma.ventures.findMany.mockResolvedValue(ventures);

      const result = await service.findAll();

      expect(mockPrisma.ventures.findMany).toHaveBeenCalledTimes(1);
      expect(result).toHaveLength(2);

      // First venture with scores
      expect(result[0]).toEqual({
        id: 'uuid-1',
        name: 'Acme Corp',
        slug: 'acme-corp',
        github_org: 'acme',
        created_at: new Date('2025-01-01'),
        repo_count: 3,
        engineer_count: 5,
        latest_scores: ventures[0].monthly_venture_scores[0],
      });

      // Second venture without scores
      expect(result[1]).toEqual({
        id: 'uuid-2',
        name: 'Beta Inc',
        slug: 'beta-inc',
        github_org: 'beta',
        created_at: new Date('2025-02-01'),
        repo_count: 1,
        engineer_count: 2,
        latest_scores: null,
      });
    });

    it('should return empty array when no ventures exist', async () => {
      mockPrisma.ventures.findMany.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual([]);
    });
  });

  // =========================================================================
  // findBySlug()
  // =========================================================================
  describe('findBySlug()', () => {
    it('should return venture detail with repos, engineers, and monthly scores', async () => {
      const ventureFromDb = {
        id: 'uuid-1',
        name: 'Acme Corp',
        slug: 'acme-corp',
        github_org: 'acme',
        api_key: 'lotl_key1',
        created_at: new Date('2025-01-01'),
        _count: { repos: 2, engineers: 3 },
        repos: [
          {
            id: 'repo-1',
            repo_url: 'https://github.com/acme/api',
            repo_name: 'api',
            github_owner: 'acme',
            github_repo: 'api',
            is_active: true,
            created_at: new Date('2025-01-01'),
          },
        ],
        engineers: [
          {
            id: 'eng-1',
            github_username: 'dev1',
            display_name: 'Developer One',
            avatar_url: 'https://example.com/avatar1.png',
            is_excluded: false,
          },
        ],
        monthly_venture_scores: [
          {
            id: 'score-1',
            venture_id: 'uuid-1',
            scoring_month: new Date('2025-06-01'),
            avg_coding_time_hrs: 4.5,
            avg_cycle_time_hrs: 24.0,
            avg_lead_time_hrs: 48.0,
            pr_throughput: 42,
            deployment_count: 10,
            engineer_count: 3,
            repo_count: 2,
          },
        ],
      };

      mockPrisma.ventures.findUnique.mockResolvedValue(ventureFromDb);

      const result = await service.findBySlug('acme-corp');

      expect(mockPrisma.ventures.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrisma.ventures.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { slug: 'acme-corp' },
        }),
      );

      expect(result).toEqual({
        id: 'uuid-1',
        name: 'Acme Corp',
        slug: 'acme-corp',
        github_org: 'acme',
        created_at: new Date('2025-01-01'),
        repo_count: 2,
        engineer_count: 3,
        latest_scores: ventureFromDb.monthly_venture_scores[0],
        repos: ventureFromDb.repos,
        engineers: ventureFromDb.engineers,
        monthly_scores: ventureFromDb.monthly_venture_scores,
      });
    });

    it('should throw NotFoundException when venture does not exist', async () => {
      mockPrisma.ventures.findUnique.mockResolvedValue(null);

      await expect(service.findBySlug('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
