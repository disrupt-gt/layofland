import { apiFetch } from './client';

// ── Types ─────────────────────────────────────────────────────────

export interface Venture {
  id: string;
  name: string;
  slug: string;
  github_org: string;
  created_at: string;
  repo_count?: number;
  engineer_count?: number;
  latest_scores?: VentureScores | null;
}

export interface VentureScores {
  scoring_month: string;
  avg_coding_time_hrs: number | null;
  avg_cycle_time_hrs: number | null;
  avg_lead_time_hrs: number | null;
  pr_throughput: number;
  deployment_count: number;
  engineer_count: number;
  repo_count: number;
}

export interface VentureDetail extends Venture {
  repos: Repo[];
  engineers: EngineerSummary[];
  monthly_scores: VentureScores[];
}

export interface Repo {
  id: string;
  repo_name: string;
  repo_url: string;
  github_owner: string;
  github_repo: string;
  is_active: boolean;
}

export interface EngineerSummary {
  id: string;
  github_username: string;
  display_name: string | null;
  avatar_url: string | null;
  composite_score: number | null;
  rank: number | null;
  prev_rank: number | null;
  pr_throughput: number;
}

export interface CreateVentureInput {
  name: string;
  github_org: string;
  slug?: string;
}

// ── API Functions ─────────────────────────────────────────────────

export async function getVentures(): Promise<Venture[]> {
  return apiFetch<Venture[]>('/ventures');
}

export async function getVenture(slug: string): Promise<VentureDetail> {
  return apiFetch<VentureDetail>(`/ventures/${slug}`);
}

export async function createVenture(
  input: CreateVentureInput,
): Promise<Venture> {
  return apiFetch<Venture>('/ventures', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
