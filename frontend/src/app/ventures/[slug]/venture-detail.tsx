'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getVenture, type VentureDetail as VentureDetailType } from '@/lib/api/ventures';
import { MetricsGrid } from '@/components/metrics/metrics-grid';
import { MonthlyChart } from '@/components/metrics/monthly-chart';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Minus,
  Building2,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface VentureDetailProps {
  slug: string;
}

export function VentureDetail({ slug }: VentureDetailProps) {
  const [venture, setVenture] = useState<VentureDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const data = await getVenture(slug);
        if (!cancelled) {
          setVenture(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load venture.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return <VentureDetailSkeleton />;
  }

  if (error || !venture) {
    return (
      <div className="space-y-6">
        <Link href="/ventures">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Back to Ventures
          </Button>
        </Link>
        <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/5 p-4 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <p>{error ?? 'Venture not found.'}</p>
        </div>
      </div>
    );
  }

  const latestScores =
    venture.monthly_scores.length > 0 ? venture.monthly_scores[0] : null;
  const previousScores =
    venture.monthly_scores.length > 1 ? venture.monthly_scores[1] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <Link href="/ventures">
          <Button variant="ghost" size="sm" className="mb-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Ventures
          </Button>
        </Link>
        <div className="flex items-center gap-3">
          <Building2 className="h-6 w-6 text-muted-foreground" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
              {venture.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              {venture.github_org}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="repos">
            Repos ({venture.repos.length})
          </TabsTrigger>
          <TabsTrigger value="engineers">
            Engineers ({venture.engineers.length})
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {latestScores ? (
            <>
              <MetricsGrid current={latestScores} previous={previousScores} />
              <MonthlyChart data={venture.monthly_scores} />
            </>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16 text-center">
              <h2 className="text-lg font-semibold">No metrics yet</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Metrics will appear here once data has been ingested.
              </p>
            </div>
          )}
        </TabsContent>

        {/* Repos Tab */}
        <TabsContent value="repos">
          {venture.repos.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16 text-center">
              <h2 className="text-lg font-semibold">No repositories</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                No repositories have been linked to this venture yet.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Repository</TableHead>
                    <TableHead>URL</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {venture.repos.map((repo) => (
                    <TableRow key={repo.id}>
                      <TableCell className="font-medium">
                        {repo.repo_name}
                      </TableCell>
                      <TableCell>
                        <a
                          href={repo.repo_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                        >
                          {repo.github_owner}/{repo.github_repo}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={repo.is_active ? 'default' : 'secondary'}
                        >
                          {repo.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* Engineers Tab */}
        <TabsContent value="engineers">
          {venture.engineers.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16 text-center">
              <h2 className="text-lg font-semibold">No engineers</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                No engineers have been associated with this venture yet.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Engineer</TableHead>
                    <TableHead className="text-right">
                      Composite Score
                    </TableHead>
                    <TableHead className="text-right">Rank</TableHead>
                    <TableHead className="text-right">Trend</TableHead>
                    <TableHead className="text-right">PRs</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {venture.engineers.map((engineer) => (
                    <TableRow key={engineer.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            {engineer.avatar_url && (
                              <AvatarImage
                                src={engineer.avatar_url}
                                alt={engineer.github_username}
                              />
                            )}
                            <AvatarFallback>
                              {engineer.github_username
                                .slice(0, 2)
                                .toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">
                              {engineer.display_name ??
                                engineer.github_username}
                            </p>
                            {engineer.display_name && (
                              <p className="text-xs text-muted-foreground">
                                @{engineer.github_username}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {engineer.composite_score != null
                          ? engineer.composite_score.toFixed(1)
                          : '--'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {engineer.rank != null ? `#${engineer.rank}` : '--'}
                      </TableCell>
                      <TableCell className="text-right">
                        <RankTrend
                          rank={engineer.rank}
                          prevRank={engineer.prev_rank}
                        />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {engineer.pr_throughput}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function RankTrend({
  rank,
  prevRank,
}: {
  rank: number | null;
  prevRank: number | null;
}) {
  if (rank == null || prevRank == null) {
    return <Minus className="ml-auto h-4 w-4 text-muted-foreground" />;
  }

  const diff = prevRank - rank; // positive = improved (lower rank number = better)

  if (diff > 0) {
    return (
      <span className="inline-flex items-center gap-1 text-emerald-500">
        <ArrowUp className="h-4 w-4" />
        <span className="text-xs tabular-nums">+{diff}</span>
      </span>
    );
  }
  if (diff < 0) {
    return (
      <span className="inline-flex items-center gap-1 text-rose-500">
        <ArrowDown className="h-4 w-4" />
        <span className="text-xs tabular-nums">{diff}</span>
      </span>
    );
  }
  return <Minus className="ml-auto h-4 w-4 text-muted-foreground" />;
}

function VentureDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-32" />
      <div className="space-y-1">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-40" />
      </div>
      <Skeleton className="h-9 w-72" />
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
