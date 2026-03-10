import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ScoringService } from './scoring.service.js';
import type {
  IngestPayload,
  IngestResultResponse,
  RegisterVentureInput,
  RegisterVentureResponse,
} from '../common/types/index.js';
import { generateSlug, generateApiKey } from '../common/types/index.js';

@Injectable()
export class IngestService {
  private readonly logger = new Logger(IngestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly scoringService: ScoringService,
  ) {}

  async processIngest(
    ventureId: string,
    payload: IngestPayload,
  ): Promise<IngestResultResponse> {
    // 1. Create sync_run with status='running'
    const syncRun = await this.prisma.sync_runs.create({
      data: {
        venture_id: ventureId,
        triggered_by: payload.triggered_by ?? null,
        status: 'running',
        started_at: new Date(),
      },
    });

    try {
      // 2. Upsert repos
      const repoMap = new Map<string, string>(); // "owner/repo" -> repo id
      for (const repo of payload.repos) {
        const upserted = await this.prisma.repos.upsert({
          where: {
            github_owner_github_repo: {
              github_owner: repo.github_owner,
              github_repo: repo.github_repo,
            },
          },
          update: {},
          create: {
            venture_id: ventureId,
            github_owner: repo.github_owner,
            github_repo: repo.github_repo,
            repo_url: repo.repo_url,
            repo_name: `${repo.github_owner}/${repo.github_repo}`,
          },
        });
        repoMap.set(`${repo.github_owner}/${repo.github_repo}`, upserted.id);
      }

      // 3. Upsert engineers
      for (const engineer of payload.engineers) {
        await this.prisma.engineers.upsert({
          where: { github_username: engineer.github_username },
          update: {
            display_name: engineer.display_name ?? undefined,
            avatar_url: engineer.avatar_url ?? undefined,
          },
          create: {
            github_username: engineer.github_username,
            display_name: engineer.display_name ?? null,
            avatar_url: engineer.avatar_url ?? null,
            primary_venture_id: ventureId,
          },
        });
      }

      // 4. Upsert PR metrics
      for (const metric of payload.pr_metrics) {
        const [owner, repo] = metric.repo.split('/');
        const repoId = repoMap.get(`${owner}/${repo}`);
        if (!repoId) {
          this.logger.warn(
            `Repo not found for PR metric: ${metric.repo}. Skipping.`,
          );
          continue;
        }

        await this.prisma.pr_metrics.upsert({
          where: {
            repo_id_github_pr_number: {
              repo_id: repoId,
              github_pr_number: metric.github_pr_number,
            },
          },
          update: {
            author_github_username: metric.author_github_username,
            first_commit_at: metric.first_commit_at
              ? new Date(metric.first_commit_at)
              : undefined,
            pr_created_at: new Date(metric.pr_created_at),
            pr_merged_at: metric.pr_merged_at
              ? new Date(metric.pr_merged_at)
              : undefined,
            coding_time_hrs: metric.coding_time_hrs ?? undefined,
            cycle_time_hrs: metric.cycle_time_hrs ?? undefined,
            lead_time_hrs: metric.lead_time_hrs ?? undefined,
            additions: metric.additions ?? undefined,
            deletions: metric.deletions ?? undefined,
            sync_run_id: syncRun.id,
          },
          create: {
            repo_id: repoId,
            sync_run_id: syncRun.id,
            github_pr_number: metric.github_pr_number,
            author_github_username: metric.author_github_username,
            first_commit_at: metric.first_commit_at
              ? new Date(metric.first_commit_at)
              : null,
            pr_created_at: new Date(metric.pr_created_at),
            pr_merged_at: metric.pr_merged_at
              ? new Date(metric.pr_merged_at)
              : null,
            coding_time_hrs: metric.coding_time_hrs ?? null,
            cycle_time_hrs: metric.cycle_time_hrs ?? null,
            lead_time_hrs: metric.lead_time_hrs ?? null,
            additions: metric.additions ?? 0,
            deletions: metric.deletions ?? 0,
          },
        });
      }

      // 5. Insert deployments
      for (const deployment of payload.deployments) {
        const [owner, repo] = deployment.repo.split('/');
        const repoId = repoMap.get(`${owner}/${repo}`);
        if (!repoId) {
          this.logger.warn(
            `Repo not found for deployment: ${deployment.repo}. Skipping.`,
          );
          continue;
        }

        await this.prisma.deployments.create({
          data: {
            repo_id: repoId,
            sync_run_id: syncRun.id,
            deployed_at: new Date(deployment.deployed_at),
            release_tag: deployment.release_tag ?? null,
            deploy_type: deployment.deploy_type ?? 'release',
          },
        });
      }

      // 6. Update sync_run to completed
      await this.prisma.sync_runs.update({
        where: { id: syncRun.id },
        data: {
          status: 'completed',
          completed_at: new Date(),
          pr_count: payload.pr_metrics.length,
          deploy_count: payload.deployments.length,
        },
      });

      // 7. Trigger scoring (best-effort — don't fail the ingest if scoring errors)
      let scoresComputed = false;
      try {
        const scoringMonth = new Date(payload.synced_at);
        await this.scoringService.computeAllScores(ventureId, scoringMonth);
        scoresComputed = true;
      } catch (scoringError) {
        this.logger.warn(
          `Scoring failed after ingest (sync_run=${syncRun.id}): ${scoringError instanceof Error ? scoringError.message : 'Unknown'}`,
        );
      }

      return {
        sync_run_id: syncRun.id,
        status: 'completed',
        pr_count: payload.pr_metrics.length,
        deploy_count: payload.deployments.length,
        scores_computed: scoresComputed,
      };
    } catch (error) {
      // On error: update sync_run to failed, re-throw
      const message = error instanceof Error ? error.message : 'Unknown error';
      await this.prisma.sync_runs.update({
        where: { id: syncRun.id },
        data: {
          status: 'failed',
          completed_at: new Date(),
          error_message: message,
        },
      });
      throw error;
    }
  }

  async registerVenture(
    input: RegisterVentureInput,
  ): Promise<RegisterVentureResponse> {
    const slug = generateSlug(input.name);
    const apiKey = generateApiKey();

    const venture = await this.prisma.ventures.create({
      data: {
        name: input.name,
        slug,
        github_org: input.github_org,
        api_key: apiKey,
      },
    });

    let reposCreated = 0;
    for (const repo of input.repos) {
      await this.prisma.repos.create({
        data: {
          venture_id: venture.id,
          github_owner: repo.github_owner,
          github_repo: repo.github_repo,
          repo_url: repo.repo_url,
          repo_name: `${repo.github_owner}/${repo.github_repo}`,
        },
      });
      reposCreated++;
    }

    return {
      venture_id: venture.id,
      slug,
      api_key: apiKey,
      repos_created: reposCreated,
    };
  }
}
