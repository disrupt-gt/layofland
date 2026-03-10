import { ArrowDown, ArrowUp, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RankBadgeProps {
  rank: number;
  prevRank: number | null;
}

export function RankBadge({ rank, prevRank }: RankBadgeProps) {
  const trend = getTrend(rank, prevRank);

  return (
    <div className="flex items-center gap-1.5">
      <span className="text-sm font-semibold tabular-nums">{rank}</span>
      <TrendArrow trend={trend} />
    </div>
  );
}

type Trend = 'improved' | 'dropped' | 'same';

function getTrend(rank: number, prevRank: number | null): Trend {
  if (prevRank == null) return 'same';
  // Lower rank number = better position, so if prev > current => improved
  if (prevRank > rank) return 'improved';
  if (prevRank < rank) return 'dropped';
  return 'same';
}

function TrendArrow({ trend }: { trend: Trend }) {
  if (trend === 'improved') {
    return (
      <ArrowUp
        className={cn('h-3.5 w-3.5 text-emerald-500')}
        aria-label="Rank improved"
      />
    );
  }
  if (trend === 'dropped') {
    return (
      <ArrowDown
        className={cn('h-3.5 w-3.5 text-rose-500')}
        aria-label="Rank dropped"
      />
    );
  }
  return (
    <Minus
      className={cn('h-3.5 w-3.5 text-muted-foreground')}
      aria-label="Rank unchanged"
    />
  );
}
