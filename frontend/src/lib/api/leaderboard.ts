import { apiFetch } from './client';

// ── Types ─────────────────────────────────────────────────────────

export interface LeaderboardEntry {
  engineer_id: string;
  github_username: string;
  display_name: string | null;
  avatar_url: string | null;
  venture_name: string;
  venture_slug: string;
  scoring_month: string;
  avg_coding_time_hrs: number | null;
  avg_cycle_time_hrs: number | null;
  avg_lead_time_hrs: number | null;
  pr_throughput: number;
  deployment_count: number;
  composite_score: number;
  rank: number;
  prev_rank: number | null;
}

export interface LeaderboardParams {
  month?: string; // YYYY-MM
  venture?: string; // venture slug
}

// ── API Functions ─────────────────────────────────────────────────

export async function getLeaderboard(
  params: LeaderboardParams = {},
): Promise<LeaderboardEntry[]> {
  const searchParams = new URLSearchParams();
  if (params.month) searchParams.set('month', params.month);
  if (params.venture) searchParams.set('venture', params.venture);

  const query = searchParams.toString();
  const path = query ? `/leaderboard?${query}` : '/leaderboard';

  return apiFetch<LeaderboardEntry[]>(path);
}
