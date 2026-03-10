'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import type { EngineerSummary } from '@/lib/api/ventures';

type SortKey = 'github_username' | 'display_name' | 'composite_score' | 'rank' | 'pr_throughput';
type SortDir = 'asc' | 'desc';

interface EngineerTableProps {
  engineers: EngineerSummary[];
}

function getInitials(name: string): string {
  return name
    .split(/[\s_-]+/)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function SortIcon({ column, sortKey, sortDir }: { column: SortKey; sortKey: SortKey; sortDir: SortDir }) {
  if (column !== sortKey) {
    return <ArrowUpDown className="ml-1 inline h-3 w-3 text-muted-foreground/50" />;
  }
  return sortDir === 'asc' ? (
    <ArrowUp className="ml-1 inline h-3 w-3" />
  ) : (
    <ArrowDown className="ml-1 inline h-3 w-3" />
  );
}

export function EngineerTable({ engineers }: EngineerTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('rank');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'rank' ? 'asc' : 'desc');
    }
  }

  const sorted = useMemo(() => {
    const copy = [...engineers];
    copy.sort((a, b) => {
      let aVal: string | number | null;
      let bVal: string | number | null;

      switch (sortKey) {
        case 'github_username':
          aVal = a.github_username.toLowerCase();
          bVal = b.github_username.toLowerCase();
          break;
        case 'display_name':
          aVal = (a.display_name ?? a.github_username).toLowerCase();
          bVal = (b.display_name ?? b.github_username).toLowerCase();
          break;
        case 'composite_score':
          aVal = a.composite_score;
          bVal = b.composite_score;
          break;
        case 'rank':
          aVal = a.rank;
          bVal = b.rank;
          break;
        case 'pr_throughput':
          aVal = a.pr_throughput;
          bVal = b.pr_throughput;
          break;
        default:
          return 0;
      }

      // Push nulls to the end
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;

      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return copy;
  }, [engineers, sortKey, sortDir]);

  if (engineers.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4">
        No engineers found for this venture.
      </p>
    );
  }

  const columns: { key: SortKey; label: string }[] = [
    { key: 'github_username', label: 'Username' },
    { key: 'display_name', label: 'Display Name' },
    { key: 'composite_score', label: 'Composite Score' },
    { key: 'rank', label: 'Rank' },
    { key: 'pr_throughput', label: 'PR Throughput' },
  ];

  return (
    <div className="overflow-x-auto rounded-lg border">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-10" />
          {columns.map((col) => (
            <TableHead key={col.key}>
              <button
                type="button"
                className="inline-flex items-center hover:text-foreground transition-colors"
                onClick={() => toggleSort(col.key)}
              >
                {col.label}
                <SortIcon column={col.key} sortKey={sortKey} sortDir={sortDir} />
              </button>
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((eng) => (
          <TableRow key={eng.id}>
            <TableCell>
              <Avatar className="size-7">
                {eng.avatar_url && (
                  <AvatarImage src={eng.avatar_url} alt={eng.github_username} />
                )}
                <AvatarFallback className="text-xs">
                  {getInitials(eng.display_name ?? eng.github_username)}
                </AvatarFallback>
              </Avatar>
            </TableCell>
            <TableCell>
              <Link
                href={`/engineers/${eng.github_username}`}
                className="font-medium text-primary hover:underline"
              >
                {eng.github_username}
              </Link>
            </TableCell>
            <TableCell className="text-muted-foreground">
              {eng.display_name ?? '\u2014'}
            </TableCell>
            <TableCell>
              {eng.composite_score != null
                ? eng.composite_score.toFixed(1)
                : '\u2014'}
            </TableCell>
            <TableCell>
              {eng.rank != null ? `#${eng.rank}` : '\u2014'}
            </TableCell>
            <TableCell>{eng.pr_throughput}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    </div>
  );
}
