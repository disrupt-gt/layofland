import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  EngineerProfileResponse,
  MonthlyEngineerScoreResponse,
  VentureBreakdownResponse,
} from '../common/types/index.js';

@Injectable()
export class EngineersService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(username: string): Promise<EngineerProfileResponse> {
    const engineer = await this.prisma.engineers.findUnique({
      where: { github_username: username },
      include: { primary_venture: true },
    });

    if (!engineer) {
      throw new NotFoundException(`Engineer '${username}' not found`);
    }

    const scores = await this.prisma.monthly_engineer_scores.findMany({
      where: { engineer_id: engineer.id },
      include: { venture: true },
      orderBy: { scoring_month: 'desc' },
    });

    const monthlyScores: MonthlyEngineerScoreResponse[] = scores.map(
      (score) => ({
        id: score.id,
        engineer_id: score.engineer_id,
        venture_id: score.venture_id,
        scoring_month: score.scoring_month,
        avg_coding_time_hrs: score.avg_coding_time_hrs,
        avg_cycle_time_hrs: score.avg_cycle_time_hrs,
        avg_lead_time_hrs: score.avg_lead_time_hrs,
        pr_throughput: score.pr_throughput,
        deployment_count: score.deployment_count,
        composite_score: score.composite_score,
        rank: score.rank,
        prev_rank: score.prev_rank,
      }),
    );

    const ventureMap = new Map<
      string,
      { name: string; slug: string; scores: MonthlyEngineerScoreResponse[] }
    >();

    for (const score of scores) {
      const ventureId = score.venture_id;
      if (!ventureMap.has(ventureId)) {
        ventureMap.set(ventureId, {
          name: score.venture.name,
          slug: score.venture.slug,
          scores: [],
        });
      }
      ventureMap.get(ventureId)!.scores.push({
        id: score.id,
        engineer_id: score.engineer_id,
        venture_id: score.venture_id,
        scoring_month: score.scoring_month,
        avg_coding_time_hrs: score.avg_coding_time_hrs,
        avg_cycle_time_hrs: score.avg_cycle_time_hrs,
        avg_lead_time_hrs: score.avg_lead_time_hrs,
        pr_throughput: score.pr_throughput,
        deployment_count: score.deployment_count,
        composite_score: score.composite_score,
        rank: score.rank,
        prev_rank: score.prev_rank,
      });
    }

    const ventureBreakdown: VentureBreakdownResponse[] = Array.from(
      ventureMap.entries(),
    ).map(([ventureId, data]) => ({
      venture_id: ventureId,
      venture_name: data.name,
      venture_slug: data.slug,
      scores: data.scores,
    }));

    return {
      id: engineer.id,
      github_username: engineer.github_username,
      display_name: engineer.display_name,
      avatar_url: engineer.avatar_url,
      is_excluded: engineer.is_excluded,
      primary_venture_id: engineer.primary_venture_id,
      primary_venture: engineer.primary_venture
        ? {
            name: engineer.primary_venture.name,
            slug: engineer.primary_venture.slug,
          }
        : null,
      created_at: engineer.created_at,
      monthly_scores: monthlyScores,
      venture_breakdown: ventureBreakdown,
    };
  }
}
