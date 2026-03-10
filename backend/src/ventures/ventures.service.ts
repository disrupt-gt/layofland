import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateVentureInput,
  VentureResponse,
  VentureDetailResponse,
} from '../common/types/index.js';
import { generateSlug, generateApiKey } from '../common/types/index.js';

@Injectable()
export class VenturesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new venture with auto-generated slug and API key.
   */
  async create(input: CreateVentureInput) {
    const slug = input.slug ?? generateSlug(input.name);
    const api_key = generateApiKey();

    return this.prisma.ventures.create({
      data: {
        name: input.name,
        slug,
        github_org: input.github_org,
        api_key,
      },
    });
  }

  /**
   * List all ventures with repo/engineer counts and the latest monthly score.
   */
  async findAll(): Promise<VentureResponse[]> {
    const ventures = await this.prisma.ventures.findMany({
      include: {
        _count: { select: { repos: true, engineers: true } },
        monthly_venture_scores: {
          orderBy: { scoring_month: 'desc' },
          take: 1,
        },
      },
      orderBy: { name: 'asc' },
    });

    return ventures.map((v) => ({
      id: v.id,
      name: v.name,
      slug: v.slug,
      github_org: v.github_org,
      created_at: v.created_at,
      repo_count: v._count.repos,
      engineer_count: v._count.engineers,
      latest_scores: v.monthly_venture_scores[0] ?? null,
    }));
  }

  /**
   * Get a single venture by slug, with its repos, non-excluded engineers,
   * and monthly venture scores ordered by scoring_month descending.
   */
  async findBySlug(slug: string): Promise<VentureDetailResponse> {
    const venture = await this.prisma.ventures.findUnique({
      where: { slug },
      include: {
        _count: { select: { repos: true, engineers: true } },
        repos: {
          orderBy: { repo_name: 'asc' },
        },
        engineers: {
          where: { is_excluded: false },
          orderBy: { github_username: 'asc' },
          select: {
            id: true,
            github_username: true,
            display_name: true,
            avatar_url: true,
            is_excluded: true,
          },
        },
        monthly_venture_scores: {
          orderBy: { scoring_month: 'desc' },
        },
      },
    });

    if (!venture) {
      throw new NotFoundException(`Venture with slug "${slug}" not found`);
    }

    return {
      id: venture.id,
      name: venture.name,
      slug: venture.slug,
      github_org: venture.github_org,
      created_at: venture.created_at,
      repo_count: venture._count.repos,
      engineer_count: venture._count.engineers,
      latest_scores: venture.monthly_venture_scores[0] ?? null,
      repos: venture.repos,
      engineers: venture.engineers,
      monthly_scores: venture.monthly_venture_scores,
    };
  }
}
