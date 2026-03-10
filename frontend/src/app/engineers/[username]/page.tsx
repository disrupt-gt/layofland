'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import {
  getEngineerProfile,
  type EngineerProfile,
  type MonthlyScore,
} from '@/lib/api/engineers';
import { ProfileHeader } from '@/components/engineers/profile-header';
import { MonthlyChart } from '@/components/metrics/monthly-chart';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';

// ── Helpers ────────────────────────────────────────────────────────

function formatMonth(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function formatHours(val: number | null): string {
  if (val == null) return '\u2014';
  return `${val.toFixed(1)}h`;
}

// ── Loading skeleton ───────────────────────────────────────────────

function ProfileSkeleton() {
  return (
    <div className="space-y-8">
      {/* Header skeleton */}
      <div className="flex items-start gap-6">
        <Skeleton className="size-20 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-40" />
        </div>
      </div>

      <Separator />

      {/* Chart skeleton */}
      <Skeleton className="h-[370px] w-full rounded-xl" />

      {/* Table skeleton */}
      <Skeleton className="h-[300px] w-full rounded-xl" />

      {/* Cards skeleton */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-[160px] rounded-xl" />
        <Skeleton className="h-[160px] rounded-xl" />
      </div>
    </div>
  );
}

// ── Error state ────────────────────────────────────────────────────

function ErrorDisplay({ message }: { message: string }) {
  return (
    <Card className="border-destructive/50">
      <CardContent className="flex items-center gap-3 pt-6">
        <AlertCircle className="size-5 text-destructive shrink-0" />
        <div>
          <p className="font-medium">Failed to load engineer profile</p>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Monthly Scores Table ───────────────────────────────────────────

function MonthlyScoresTable({ scores }: { scores: MonthlyScore[] }) {
  if (scores.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Monthly Scores</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No monthly score data available yet.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">Monthly Scores</CardTitle>
      </CardHeader>
      <CardContent className="px-0 sm:px-6">
        <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="whitespace-nowrap">Month</TableHead>
              <TableHead className="whitespace-nowrap">Venture</TableHead>
              <TableHead className="whitespace-nowrap">Coding Time</TableHead>
              <TableHead className="whitespace-nowrap">Cycle Time</TableHead>
              <TableHead className="whitespace-nowrap">Lead Time</TableHead>
              <TableHead className="whitespace-nowrap">Throughput</TableHead>
              <TableHead className="whitespace-nowrap">Deploys</TableHead>
              <TableHead className="whitespace-nowrap">Composite</TableHead>
              <TableHead className="whitespace-nowrap">Rank</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {scores.map((score) => (
              <TableRow key={`${score.scoring_month}-${score.venture_id}`}>
                <TableCell className="font-medium">
                  {formatMonth(score.scoring_month)}
                </TableCell>
                <TableCell>
                  <Link
                    href={`/ventures/${score.venture_slug}`}
                    className="text-primary hover:underline"
                  >
                    {score.venture_name}
                  </Link>
                </TableCell>
                <TableCell>{formatHours(score.avg_coding_time_hrs)}</TableCell>
                <TableCell>{formatHours(score.avg_cycle_time_hrs)}</TableCell>
                <TableCell>{formatHours(score.avg_lead_time_hrs)}</TableCell>
                <TableCell>{score.pr_throughput}</TableCell>
                <TableCell>{score.deployment_count}</TableCell>
                <TableCell className="font-medium">
                  {score.composite_score.toFixed(1)}
                </TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-1">
                    #{score.rank}
                    {score.prev_rank != null && score.prev_rank !== score.rank && (
                      <span
                        className={
                          score.rank < score.prev_rank
                            ? 'text-emerald-600 text-xs'
                            : 'text-red-500 text-xs'
                        }
                      >
                        {score.rank < score.prev_rank
                          ? `\u25B2${score.prev_rank - score.rank}`
                          : `\u25BC${score.rank - score.prev_rank}`}
                      </span>
                    )}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Venture Breakdown Cards ────────────────────────────────────────

function VentureBreakdownCards({
  profile,
}: {
  profile: EngineerProfile;
}) {
  if (profile.venture_breakdown.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      <h2 className="text-sm font-medium">Per-Venture Breakdown</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {profile.venture_breakdown.map((vb) => (
          <Card key={vb.venture_id}>
            <CardHeader>
              <CardTitle className="text-sm">
                <Link
                  href={`/ventures/${vb.venture_slug}`}
                  className="text-primary hover:underline"
                >
                  {vb.venture_name}
                </Link>
              </CardTitle>
              <CardDescription>
                {vb.months_active} month{vb.months_active !== 1 ? 's' : ''} active
                {' \u00B7 '}
                {vb.total_prs} PR{vb.total_prs !== 1 ? 's' : ''} total
              </CardDescription>
            </CardHeader>
            <CardContent>
              {vb.latest_score ? (
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div>
                    <p className="text-muted-foreground">Composite</p>
                    <p className="font-medium">
                      {vb.latest_score.composite_score.toFixed(1)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Rank</p>
                    <p className="font-medium">#{vb.latest_score.rank}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Throughput</p>
                    <p className="font-medium">{vb.latest_score.pr_throughput} PRs</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Deploys</p>
                    <p className="font-medium">{vb.latest_score.deployment_count}</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No scores recorded yet.
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ── Page Component ─────────────────────────────────────────────────

export default function EngineerProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = use(params);

  const [profile, setProfile] = useState<EngineerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function fetchProfile() {
      try {
        setLoading(true);
        setError(null);
        const data = await getEngineerProfile(username);
        if (!cancelled) {
          setProfile(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'An unexpected error occurred.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchProfile();
    return () => {
      cancelled = true;
    };
  }, [username]);

  // Derive the primary venture name from the breakdown data
  const primaryVentureName = profile
    ? profile.venture_breakdown.find(
        (vb) => vb.venture_id === profile.primary_venture_id,
      )?.venture_name
    : undefined;

  // Prepare chart data from monthly scores
  const chartData = profile
    ? profile.monthly_scores.map((s) => ({
        scoring_month: s.scoring_month,
        avg_coding_time_hrs: s.avg_coding_time_hrs,
        avg_cycle_time_hrs: s.avg_cycle_time_hrs,
        avg_lead_time_hrs: s.avg_lead_time_hrs,
        pr_throughput: s.pr_throughput,
        deployment_count: s.deployment_count,
      }))
    : [];

  return (
    <div className="space-y-8">
      {/* Back link */}
      <Link
        href="/ventures"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="size-4" />
        Back
      </Link>

      {loading && <ProfileSkeleton />}

      {!loading && error && <ErrorDisplay message={error} />}

      {!loading && profile && (
        <>
          <ProfileHeader
            profile={profile}
            primaryVentureName={primaryVentureName}
          />

          <Separator />

          <MonthlyChart
            data={chartData}
            title={`${profile.display_name ?? profile.github_username} \u2014 Monthly Trends`}
          />

          <MonthlyScoresTable scores={profile.monthly_scores} />

          <VentureBreakdownCards profile={profile} />
        </>
      )}
    </div>
  );
}
