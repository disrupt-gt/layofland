'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { RankBadge } from './rank-badge';
import type { LeaderboardEntry } from '@/lib/api/leaderboard';
import { cn } from '@/lib/utils';

// ── Sorting ────────────────────────────────────────────────────────

type SortKey = keyof Pick<
  LeaderboardEntry,
  | 'rank'
  | 'display_name'
  | 'venture_name'
  | 'avg_coding_time_hrs'
  | 'avg_cycle_time_hrs'
  | 'avg_lead_time_hrs'
  | 'pr_throughput'
  | 'deployment_count'
  | 'composite_score'
>;

type SortDirection = 'asc' | 'desc';

interface SortState {
  key: SortKey;
  direction: SortDirection;
}

const columns: { key: SortKey; label: string; align?: 'right' }[] = [
  { key: 'rank', label: 'Rank' },
  { key: 'display_name', label: 'Engineer' },
  { key: 'venture_name', label: 'Venture' },
  { key: 'avg_coding_time_hrs', label: 'Coding Time', align: 'right' },
  { key: 'avg_cycle_time_hrs', label: 'Cycle Time', align: 'right' },
  { key: 'avg_lead_time_hrs', label: 'Lead Time', align: 'right' },
  { key: 'pr_throughput', label: 'PR Throughput', align: 'right' },
  { key: 'deployment_count', label: 'Deployments', align: 'right' },
  { key: 'composite_score', label: 'Score', align: 'right' },
];

function compare(a: LeaderboardEntry, b: LeaderboardEntry, key: SortKey): number {
  const av = a[key];
  const bv = b[key];

  // Handle nulls — push them to the end
  if (av == null && bv == null) return 0;
  if (av == null) return 1;
  if (bv == null) return -1;

  if (typeof av === 'string' && typeof bv === 'string') {
    return av.localeCompare(bv, undefined, { sensitivity: 'base' });
  }

  return (av as number) - (bv as number);
}

// ── Formatting helpers ─────────────────────────────────────────────

function formatHours(val: number | null): string {
  if (val == null) return '--';
  return `${val.toFixed(1)}h`;
}

function formatNumber(val: number): string {
  return val.toLocaleString();
}

function getInitials(name: string | null, username: string): string {
  if (name) {
    return name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }
  return username.slice(0, 2).toUpperCase();
}

// ── Component ──────────────────────────────────────────────────────

interface LeaderboardTableProps {
  data: LeaderboardEntry[];
}

export function LeaderboardTable({ data }: LeaderboardTableProps) {
  const [sort, setSort] = useState<SortState>({ key: 'rank', direction: 'asc' });

  const sorted = useMemo(() => {
    const copy = [...data];
    copy.sort((a, b) => {
      const result = compare(a, b, sort.key);
      return sort.direction === 'asc' ? result : -result;
    });
    return copy;
  }, [data, sort]);

  function handleSort(key: SortKey) {
    setSort((prev) => {
      if (prev.key === key) {
        return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { key, direction: 'asc' };
    });
  }

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
        <p className="text-muted-foreground">No leaderboard data found.</p>
        <p className="text-sm text-muted-foreground">
          Try adjusting the filters or check back later.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map((col) => (
            <TableHead
              key={col.key}
              className={cn(
                'cursor-pointer select-none whitespace-nowrap',
                col.align === 'right' && 'text-right',
              )}
              onClick={() => handleSort(col.key)}
            >
              <span className="inline-flex items-center gap-1">
                {col.label}
                <SortIcon columnKey={col.key} sort={sort} />
              </span>
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((entry) => (
          <TableRow key={entry.engineer_id}>
            {/* Rank */}
            <TableCell>
              <RankBadge rank={entry.rank} prevRank={entry.prev_rank} />
            </TableCell>

            {/* Engineer */}
            <TableCell>
              <Link
                href={`/engineers/${entry.github_username}`}
                className="flex items-center gap-2 hover:underline"
              >
                <Avatar className="h-7 w-7">
                  {entry.avatar_url && (
                    <AvatarImage
                      src={entry.avatar_url}
                      alt={entry.display_name ?? entry.github_username}
                    />
                  )}
                  <AvatarFallback className="text-xs">
                    {getInitials(entry.display_name, entry.github_username)}
                  </AvatarFallback>
                </Avatar>
                <span className="font-medium">
                  {entry.display_name ?? entry.github_username}
                </span>
              </Link>
            </TableCell>

            {/* Venture */}
            <TableCell>
              <Badge variant="secondary">{entry.venture_name}</Badge>
            </TableCell>

            {/* Coding Time */}
            <TableCell className="text-right tabular-nums">
              {formatHours(entry.avg_coding_time_hrs)}
            </TableCell>

            {/* Cycle Time */}
            <TableCell className="text-right tabular-nums">
              {formatHours(entry.avg_cycle_time_hrs)}
            </TableCell>

            {/* Lead Time */}
            <TableCell className="text-right tabular-nums">
              {formatHours(entry.avg_lead_time_hrs)}
            </TableCell>

            {/* PR Throughput */}
            <TableCell className="text-right tabular-nums">
              {formatNumber(entry.pr_throughput)}
            </TableCell>

            {/* Deployments */}
            <TableCell className="text-right tabular-nums">
              {formatNumber(entry.deployment_count)}
            </TableCell>

            {/* Composite Score */}
            <TableCell className="text-right tabular-nums font-semibold">
              {entry.composite_score.toFixed(1)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    </div>
  );
}

// ── Sort icon sub-component ────────────────────────────────────────

function SortIcon({ columnKey, sort }: { columnKey: SortKey; sort: SortState }) {
  if (sort.key !== columnKey) {
    return <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/50" />;
  }
  if (sort.direction === 'asc') {
    return <ArrowUp className="h-3.5 w-3.5" />;
  }
  return <ArrowDown className="h-3.5 w-3.5" />;
}
