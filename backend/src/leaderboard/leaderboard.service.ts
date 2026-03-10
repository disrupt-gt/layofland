import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  LeaderboardEntryResponse,
  LeaderboardQueryParams,
} from '../common/types/index.js';

@Injectable()
export class LeaderboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getLeaderboard(
    params: LeaderboardQueryParams,
  ): Promise<LeaderboardEntryResponse[]> {
    const scoringMonth = this.parseMonth(params.month);

    const where: Record<string, unknown> = {
      scoring_month: scoringMonth,
      engineer: { is_excluded: false },
    };

    if (params.venture_slug) {
      where.venture = { slug: params.venture_slug };
    }

    const scores = await this.prisma.monthly_engineer_scores.findMany({
      where,
      include: {
        engineer: true,
        venture: true,
      },
      orderBy: { rank: 'asc' },
    });

    return scores.map((score) => ({
      rank: score.rank!,
      prev_rank: score.prev_rank,
      rank_change:
        score.prev_rank !== null && score.rank !== null
          ? score.prev_rank - score.rank
          : null,
      engineer: {
        id: score.engineer.id,
        github_username: score.engineer.github_username,
        display_name: score.engineer.display_name,
        avatar_url: score.engineer.avatar_url,
        is_excluded: score.engineer.is_excluded,
      },
      venture_name: score.venture.name,
      venture_slug: score.venture.slug,
      avg_coding_time_hrs: score.avg_coding_time_hrs,
      avg_cycle_time_hrs: score.avg_cycle_time_hrs,
      avg_lead_time_hrs: score.avg_lead_time_hrs,
      pr_throughput: score.pr_throughput,
      deployment_count: score.deployment_count,
      composite_score: score.composite_score,
    }));
  }

  private parseMonth(month?: string): Date {
    if (month) {
      return new Date(`${month}-01`);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
}
