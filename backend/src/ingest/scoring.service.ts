import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

// ---------------------------------------------------------------------------
// Internal types for aggregation
// ---------------------------------------------------------------------------

interface EngineerMetrics {
  engineerId: string;
  githubUsername: string;
  avgCodingTimeHrs: number | null;
  avgCycleTimeHrs: number | null;
  avgLeadTimeHrs: number | null;
  prThroughput: number;
  deploymentCount: number;
  repoIds: Set<string>;
}

interface ScoredEngineer extends EngineerMetrics {
  compositeScore: number;
  rank: number;
  prevRank: number | null;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

@Injectable()
export class ScoringService {
  constructor(private readonly prisma: PrismaService) {}

  // -------------------------------------------------------------------------
  // Public: percentile helper (exposed for testing)
  // -------------------------------------------------------------------------

  /**
   * Compute the percentile of `value` within `values` using the formula:
   *   (count_below + 0.5 * count_equal) / total * 100
   *
   * Returns a number between 0 and 100.
   */
  computePercentile(values: number[], value: number): number {
    const total = values.length;
    if (total === 0) return 50;
    const below = values.filter((v) => v < value).length;
    const equal = values.filter((v) => v === value).length;
    return ((below + 0.5 * equal) / total) * 100;
  }

  // -------------------------------------------------------------------------
  // Public: compute monthly engineer scores
  // -------------------------------------------------------------------------

  async computeMonthlyScores(
    ventureId: string,
    scoringMonth: Date,
  ): Promise<void> {
    const monthStart = this.firstDayOfMonth(scoringMonth);
    const monthEnd = this.firstDayOfNextMonth(scoringMonth);

    // 1. Get repos for this venture
    const repos = await this.prisma.repos.findMany({
      where: { venture_id: ventureId },
      select: { id: true },
    });
    const repoIds = repos.map((r) => r.id);
    if (repoIds.length === 0) return;

    // 2. Get all merged PR metrics for this venture's repos in this month
    const prMetrics = await this.prisma.pr_metrics.findMany({
      where: {
        repo_id: { in: repoIds },
        pr_merged_at: { gte: monthStart, lt: monthEnd },
      },
    });

    if (prMetrics.length === 0) return;

    // 3. Get engineers and build exclusion/id lookup
    const engineers = await this.prisma.engineers.findMany({
      where: {
        github_username: {
          in: [...new Set(prMetrics.map((pr) => pr.author_github_username))],
        },
      },
    });

    const engineerMap = new Map<
      string,
      { id: string; github_username: string; is_excluded: boolean }
    >();
    for (const eng of engineers) {
      engineerMap.set(eng.github_username, eng);
    }

    // 4. Get deployments for this venture's repos in this month
    const deployments = await this.prisma.deployments.findMany({
      where: {
        repo_id: { in: repoIds },
        deployed_at: { gte: monthStart, lt: monthEnd },
      },
    });

    // Count deployments per repo
    const deploymentsPerRepo = new Map<string, number>();
    for (const dep of deployments) {
      const current = deploymentsPerRepo.get(dep.repo_id) ?? 0;
      deploymentsPerRepo.set(dep.repo_id, current + 1);
    }

    // 5. Aggregate PR metrics per engineer (non-excluded only)
    const metricsMap = new Map<string, EngineerMetrics>();

    for (const pr of prMetrics) {
      const eng = engineerMap.get(pr.author_github_username);
      if (!eng || eng.is_excluded) continue;

      if (!metricsMap.has(pr.author_github_username)) {
        metricsMap.set(pr.author_github_username, {
          engineerId: eng.id,
          githubUsername: pr.author_github_username,
          avgCodingTimeHrs: null,
          avgCycleTimeHrs: null,
          avgLeadTimeHrs: null,
          prThroughput: 0,
          deploymentCount: 0,
          repoIds: new Set<string>(),
        });
      }

      const m = metricsMap.get(pr.author_github_username)!;
      m.prThroughput += 1;
      m.repoIds.add(pr.repo_id);
    }

    // Compute averages for time metrics (skipping nulls)
    for (const [username, metrics] of metricsMap) {
      const userPrs = prMetrics.filter(
        (pr) => pr.author_github_username === username,
      );

      const codingTimes = userPrs
        .map((pr) => pr.coding_time_hrs)
        .filter((v): v is NonNullable<typeof v> => v != null)
        .map(Number);
      const cycleTimes = userPrs
        .map((pr) => pr.cycle_time_hrs)
        .filter((v): v is NonNullable<typeof v> => v != null)
        .map(Number);
      const leadTimes = userPrs
        .map((pr) => pr.lead_time_hrs)
        .filter((v): v is NonNullable<typeof v> => v != null)
        .map(Number);

      metrics.avgCodingTimeHrs =
        codingTimes.length > 0 ? this.avg(codingTimes) : null;
      metrics.avgCycleTimeHrs =
        cycleTimes.length > 0 ? this.avg(cycleTimes) : null;
      metrics.avgLeadTimeHrs =
        leadTimes.length > 0 ? this.avg(leadTimes) : null;
    }

    // 6. Attribute deployments to engineers based on repo overlap
    for (const metrics of metricsMap.values()) {
      let totalDeploys = 0;
      for (const repoId of metrics.repoIds) {
        totalDeploys += deploymentsPerRepo.get(repoId) ?? 0;
      }
      metrics.deploymentCount = totalDeploys;
    }

    // 7. Compute percentile-based composite scores
    const engineerMetrics = [...metricsMap.values()];
    if (engineerMetrics.length === 0) return;

    const codingValues = engineerMetrics
      .map((m) => m.avgCodingTimeHrs)
      .filter((v): v is number => v != null);
    const cycleValues = engineerMetrics
      .map((m) => m.avgCycleTimeHrs)
      .filter((v): v is number => v != null);
    const leadValues = engineerMetrics
      .map((m) => m.avgLeadTimeHrs)
      .filter((v): v is number => v != null);
    const throughputValues = engineerMetrics.map((m) => m.prThroughput);
    const deployValues = engineerMetrics.map((m) => m.deploymentCount);

    const scored: ScoredEngineer[] = engineerMetrics.map((m) => {
      const pctlCoding =
        m.avgCodingTimeHrs != null
          ? this.computePercentile(codingValues, m.avgCodingTimeHrs)
          : 50;
      const pctlCycle =
        m.avgCycleTimeHrs != null
          ? this.computePercentile(cycleValues, m.avgCycleTimeHrs)
          : 50;
      const pctlLead =
        m.avgLeadTimeHrs != null
          ? this.computePercentile(leadValues, m.avgLeadTimeHrs)
          : 50;
      const pctlThroughput = this.computePercentile(
        throughputValues,
        m.prThroughput,
      );
      const pctlDeploy = this.computePercentile(
        deployValues,
        m.deploymentCount,
      );

      // Composite: lower time = better (invert), higher throughput/deploy = better
      const composite =
        (100 - pctlCoding) * 0.2 +
        (100 - pctlCycle) * 0.2 +
        (100 - pctlLead) * 0.2 +
        pctlThroughput * 0.2 +
        pctlDeploy * 0.2;

      return {
        ...m,
        compositeScore: Math.round(composite * 100) / 100,
        rank: 0,
        prevRank: null,
      };
    });

    // 8. Sort by composite desc and assign ranks
    scored.sort((a, b) => b.compositeScore - a.compositeScore);
    scored.forEach((s, i) => {
      s.rank = i + 1;
    });

    // 9. Fetch previous month scores for prev_rank
    const prevMonth = this.firstDayOfPreviousMonth(scoringMonth);
    const prevScores = await this.prisma.monthly_engineer_scores.findMany({
      where: {
        venture_id: ventureId,
        scoring_month: prevMonth,
      },
      select: { engineer_id: true, rank: true },
    });

    const prevRankMap = new Map<string, number>();
    for (const ps of prevScores) {
      if (ps.rank != null) {
        prevRankMap.set(ps.engineer_id, ps.rank);
      }
    }

    for (const s of scored) {
      s.prevRank = prevRankMap.get(s.engineerId) ?? null;
    }

    // 10. Upsert into monthly_engineer_scores
    for (const s of scored) {
      const data = {
        engineer_id: s.engineerId,
        venture_id: ventureId,
        scoring_month: monthStart,
        avg_coding_time_hrs: s.avgCodingTimeHrs,
        avg_cycle_time_hrs: s.avgCycleTimeHrs,
        avg_lead_time_hrs: s.avgLeadTimeHrs,
        pr_throughput: s.prThroughput,
        deployment_count: s.deploymentCount,
        composite_score: s.compositeScore,
        rank: s.rank,
        prev_rank: s.prevRank,
      };

      await this.prisma.monthly_engineer_scores.upsert({
        where: {
          engineer_id_venture_id_scoring_month: {
            engineer_id: s.engineerId,
            venture_id: ventureId,
            scoring_month: monthStart,
          },
        },
        create: data,
        update: data,
      });
    }
  }

  // -------------------------------------------------------------------------
  // Public: compute venture-level scores
  // -------------------------------------------------------------------------

  async computeVentureScores(
    ventureId: string,
    scoringMonth: Date,
  ): Promise<void> {
    const monthStart = this.firstDayOfMonth(scoringMonth);
    const monthEnd = this.firstDayOfNextMonth(scoringMonth);

    // 1. Get engineer scores for this venture + month
    const engineerScores = await this.prisma.monthly_engineer_scores.findMany({
      where: {
        venture_id: ventureId,
        scoring_month: monthStart,
      },
    });

    if (engineerScores.length === 0) {
      // Still upsert a zero-row if no engineers
      const zeroData = {
        venture_id: ventureId,
        scoring_month: monthStart,
        avg_coding_time_hrs: null,
        avg_cycle_time_hrs: null,
        avg_lead_time_hrs: null,
        pr_throughput: 0,
        deployment_count: 0,
        engineer_count: 0,
        repo_count: 0,
      };
      await this.prisma.monthly_venture_scores.upsert({
        where: {
          venture_id_scoring_month: {
            venture_id: ventureId,
            scoring_month: monthStart,
          },
        },
        create: zeroData,
        update: zeroData,
      });
      return;
    }

    // 2. Aggregate metrics
    const codingTimes = engineerScores
      .map((s) => s.avg_coding_time_hrs)
      .filter((v): v is NonNullable<typeof v> => v != null)
      .map(Number);
    const cycleTimes = engineerScores
      .map((s) => s.avg_cycle_time_hrs)
      .filter((v): v is NonNullable<typeof v> => v != null)
      .map(Number);
    const leadTimes = engineerScores
      .map((s) => s.avg_lead_time_hrs)
      .filter((v): v is NonNullable<typeof v> => v != null)
      .map(Number);

    const avgCoding = codingTimes.length > 0 ? this.avg(codingTimes) : null;
    const avgCycle = cycleTimes.length > 0 ? this.avg(cycleTimes) : null;
    const avgLead = leadTimes.length > 0 ? this.avg(leadTimes) : null;

    const totalThroughput = engineerScores.reduce(
      (sum, s) => sum + s.pr_throughput,
      0,
    );
    const totalDeploys = engineerScores.reduce(
      (sum, s) => sum + s.deployment_count,
      0,
    );

    // 3. Count distinct active repos with PR activity
    const repos = await this.prisma.repos.findMany({
      where: { venture_id: ventureId },
      select: { id: true },
    });
    const repoIds = repos.map((r) => r.id);

    const prMetricsForRepoCount = await this.prisma.pr_metrics.findMany({
      where: {
        repo_id: { in: repoIds },
        pr_merged_at: { gte: monthStart, lt: monthEnd },
      },
      select: { repo_id: true },
    });

    const activeRepoIds = new Set(
      prMetricsForRepoCount.map((pr) => pr.repo_id),
    );

    // 4. Upsert venture score
    const data = {
      venture_id: ventureId,
      scoring_month: monthStart,
      avg_coding_time_hrs:
        avgCoding != null ? Math.round(avgCoding * 100) / 100 : null,
      avg_cycle_time_hrs:
        avgCycle != null ? Math.round(avgCycle * 100) / 100 : null,
      avg_lead_time_hrs:
        avgLead != null ? Math.round(avgLead * 100) / 100 : null,
      pr_throughput: totalThroughput,
      deployment_count: totalDeploys,
      engineer_count: engineerScores.length,
      repo_count: activeRepoIds.size,
    };

    await this.prisma.monthly_venture_scores.upsert({
      where: {
        venture_id_scoring_month: {
          venture_id: ventureId,
          scoring_month: monthStart,
        },
      },
      create: data,
      update: data,
    });
  }

  // -------------------------------------------------------------------------
  // Public: convenience wrapper
  // -------------------------------------------------------------------------

  async computeAllScores(ventureId: string, scoringMonth: Date): Promise<void> {
    await this.computeMonthlyScores(ventureId, scoringMonth);
    await this.computeVentureScores(ventureId, scoringMonth);
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  private firstDayOfMonth(date: Date): Date {
    return new Date(Date.UTC(date.getFullYear(), date.getMonth(), 1));
  }

  private firstDayOfNextMonth(date: Date): Date {
    return new Date(Date.UTC(date.getFullYear(), date.getMonth() + 1, 1));
  }

  private firstDayOfPreviousMonth(date: Date): Date {
    return new Date(Date.UTC(date.getFullYear(), date.getMonth() - 1, 1));
  }

  private avg(values: number[]): number {
    return values.reduce((sum, v) => sum + v, 0) / values.length;
  }
}
