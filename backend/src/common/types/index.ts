// ============================================================
// LOTL Speed Dashboard v2 — Shared TypeScript Types
// ============================================================

import type { Prisma } from '@prisma/client';

type Decimal = Prisma.Decimal;

// --- Venture ---

export interface VentureResponse {
  id: string;
  name: string;
  slug: string;
  github_org: string;
  created_at: Date;
  repo_count?: number;
  engineer_count?: number;
  latest_scores?: MonthlyVentureScoreResponse | null;
}

export interface VentureDetailResponse extends VentureResponse {
  repos: RepoResponse[];
  engineers: EngineerSummaryResponse[];
  monthly_scores: MonthlyVentureScoreResponse[];
}

export interface CreateVentureInput {
  name: string;
  slug?: string;
  github_org: string;
}

// --- Repo ---

export interface RepoResponse {
  id: string;
  repo_url: string;
  repo_name: string;
  github_owner: string;
  github_repo: string;
  is_active: boolean;
  created_at: Date;
}

// --- Engineer ---

export interface EngineerSummaryResponse {
  id: string;
  github_username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_excluded: boolean;
}

export interface EngineerProfileResponse extends EngineerSummaryResponse {
  primary_venture_id: string | null;
  primary_venture?: { name: string; slug: string } | null;
  created_at: Date;
  monthly_scores: MonthlyEngineerScoreResponse[];
  venture_breakdown: VentureBreakdownResponse[];
}

export interface VentureBreakdownResponse {
  venture_id: string;
  venture_name: string;
  venture_slug: string;
  scores: MonthlyEngineerScoreResponse[];
}

// --- Scores ---

export interface MonthlyEngineerScoreResponse {
  id: string;
  engineer_id: string;
  venture_id: string;
  scoring_month: Date;
  avg_coding_time_hrs: Decimal | null;
  avg_cycle_time_hrs: Decimal | null;
  avg_lead_time_hrs: Decimal | null;
  pr_throughput: number;
  deployment_count: number;
  composite_score: Decimal | null;
  rank: number | null;
  prev_rank: number | null;
}

export interface MonthlyVentureScoreResponse {
  id: string;
  venture_id: string;
  scoring_month: Date;
  avg_coding_time_hrs: Decimal | null;
  avg_cycle_time_hrs: Decimal | null;
  avg_lead_time_hrs: Decimal | null;
  pr_throughput: number;
  deployment_count: number;
  engineer_count: number;
  repo_count: number;
}

// --- Leaderboard ---

export interface LeaderboardEntryResponse {
  rank: number;
  prev_rank: number | null;
  rank_change: number | null;
  engineer: EngineerSummaryResponse;
  venture_name: string;
  venture_slug: string;
  avg_coding_time_hrs: Decimal | null;
  avg_cycle_time_hrs: Decimal | null;
  avg_lead_time_hrs: Decimal | null;
  pr_throughput: number;
  deployment_count: number;
  composite_score: Decimal | null;
}

export interface LeaderboardQueryParams {
  month?: string; // YYYY-MM format
  venture_slug?: string;
}

// --- Ingestion ---

export interface IngestPayload {
  venture_slug: string;
  synced_at: string;
  triggered_by?: string;
  repos: IngestRepo[];
  engineers: IngestEngineer[];
  pr_metrics: IngestPrMetric[];
  deployments: IngestDeployment[];
}

export interface IngestRepo {
  github_owner: string;
  github_repo: string;
  repo_url: string;
}

export interface IngestEngineer {
  github_username: string;
  display_name?: string;
  avatar_url?: string;
}

export interface IngestPrMetric {
  repo: string; // "owner/repo" format
  github_pr_number: number;
  author_github_username: string;
  first_commit_at?: string;
  pr_created_at: string;
  pr_merged_at?: string;
  coding_time_hrs?: number;
  cycle_time_hrs?: number;
  lead_time_hrs?: number;
  additions?: number;
  deletions?: number;
}

export interface IngestDeployment {
  repo: string; // "owner/repo" format
  deployed_at: string;
  release_tag?: string;
  deploy_type?: 'release' | 'deployment' | 'tag';
}

export interface IngestResultResponse {
  sync_run_id: string;
  status: string;
  pr_count: number;
  deploy_count: number;
  scores_computed: boolean;
}

// --- Registration ---

export interface RegisterVentureInput {
  name: string;
  github_org: string;
  repos: IngestRepo[];
}

export interface RegisterVentureResponse {
  venture_id: string;
  slug: string;
  api_key: string;
  repos_created: number;
}

// --- Utility ---

export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function generateApiKey(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let key = 'lotl_';
  for (let i = 0; i < 32; i++) {
    key += chars[Math.floor(Math.random() * chars.length)];
  }
  return key;
}
