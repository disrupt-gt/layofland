'use client';

import { useCallback, useEffect, useState } from 'react';
import { getLeaderboard } from '@/lib/api/leaderboard';
import type { LeaderboardEntry } from '@/lib/api/leaderboard';
import {
  LeaderboardFilters,
  type LeaderboardFilterValues,
} from '@/components/leaderboard/leaderboard-filters';
import { LeaderboardTable } from '@/components/leaderboard/leaderboard-table';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/** Return the current month as YYYY-MM. */
function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function LeaderboardPage() {
  const [filters, setFilters] = useState<LeaderboardFilterValues>({
    month: currentMonth(),
    venture: '',
  });

  const [data, setData] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const entries = await getLeaderboard({
        month: filters.month,
        venture: filters.venture || undefined,
      });
      setData(entries);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to load leaderboard data.';
      setError(message);
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [filters.month, filters.venture]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Leaderboard</h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Engineer rankings by composite performance score.
        </p>
      </div>

      {/* Filters */}
      <LeaderboardFilters value={filters} onChange={setFilters} />

      {/* Content */}
      {loading && <LeaderboardSkeleton />}

      {error && (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-destructive">{error}</p>
            <button
              type="button"
              onClick={fetchData}
              className="mt-2 text-sm text-primary underline hover:no-underline"
            >
              Retry
            </button>
          </CardContent>
        </Card>
      )}

      {!loading && !error && <LeaderboardTable data={data} />}
    </div>
  );
}

/** Loading skeleton matching the table layout. */
function LeaderboardSkeleton() {
  return (
    <div className="space-y-3 overflow-hidden">
      {/* Header skeleton */}
      <div className="flex gap-4 overflow-x-auto">
        {Array.from({ length: 9 }).map((_, i) => (
          <Skeleton key={i} className="h-4 w-24 shrink-0" />
        ))}
      </div>

      {/* Row skeletons */}
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="h-5 w-8 shrink-0" />
          <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
          <Skeleton className="h-4 w-32 shrink-0" />
          <Skeleton className="h-5 w-20 shrink-0" />
          <Skeleton className="hidden h-4 w-16 sm:block" />
          <Skeleton className="hidden h-4 w-16 sm:block" />
          <Skeleton className="hidden h-4 w-16 md:block" />
          <Skeleton className="hidden h-4 w-12 md:block" />
          <Skeleton className="hidden h-4 w-12 lg:block" />
        </div>
      ))}
    </div>
  );
}
