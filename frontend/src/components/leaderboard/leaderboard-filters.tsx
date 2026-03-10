'use client';

import { useEffect, useState } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getVentures } from '@/lib/api/ventures';
import type { Venture } from '@/lib/api/ventures';

export interface LeaderboardFilterValues {
  month: string;
  venture: string; // venture slug or '' for all
}

interface LeaderboardFiltersProps {
  value: LeaderboardFilterValues;
  onChange: (filters: LeaderboardFilterValues) => void;
}

/** Generate a list of YYYY-MM options for the last 12 months including current. */
function generateMonthOptions(): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  const now = new Date();

  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
    });
    options.push({ value, label });
  }

  return options;
}

export function LeaderboardFilters({ value, onChange }: LeaderboardFiltersProps) {
  const [ventures, setVentures] = useState<Venture[]>([]);
  const monthOptions = generateMonthOptions();

  useEffect(() => {
    let cancelled = false;

    getVentures()
      .then((data) => {
        if (!cancelled) setVentures(data);
      })
      .catch(() => {
        // Ventures failed to load; the filter will still work without venture options.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      {/* Month selector */}
      <Select
        value={value.month}
        onValueChange={(month) => onChange({ ...value, month })}
      >
        <SelectTrigger className="w-full sm:w-[180px]">
          <SelectValue placeholder="Select month" />
        </SelectTrigger>
        <SelectContent>
          {monthOptions.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Venture selector */}
      <Select
        value={value.venture || 'all'}
        onValueChange={(v) => onChange({ ...value, venture: v === 'all' ? '' : v })}
      >
        <SelectTrigger className="w-full sm:w-[200px]">
          <SelectValue placeholder="All ventures" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All ventures</SelectItem>
          {ventures.map((v) => (
            <SelectItem key={v.id} value={v.slug}>
              {v.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
