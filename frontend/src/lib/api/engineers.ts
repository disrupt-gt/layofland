import { apiFetch } from './client';

// ── Types ─────────────────────────────────────────────────────────

export interface EngineerProfile {
  id: string;
  github_username: string;
  display_name: string | null;
  avatar_url: string | null;
  primary_venture_id: string | null;
  is_excluded: boolean;
  monthly_scores: MonthlyScore[];
  venture_breakdown: VentureBreakdown[];
}

export interface MonthlyScore {
  scoring_month: string;
  venture_id: string;
  venture_name: string;
  venture_slug: string;
  avg_coding_time_hrs: number | null;
  avg_cycle_time_hrs: number | null;
  avg_lead_time_hrs: number | null;
  pr_throughput: number;
  deployment_count: number;
  composite_score: number;
  rank: number;
  prev_rank: number | null;
}

export interface VentureBreakdown {
  venture_id: string;
  venture_name: string;
  venture_slug: string;
  latest_score: MonthlyScore | null;
  total_prs: number;
  months_active: number;
}

// ── API Functions ─────────────────────────────────────────────────

export async function getEngineerProfile(
  username: string,
): Promise<EngineerProfile> {
  return apiFetch<EngineerProfile>(`/engineers/${username}`);
}
