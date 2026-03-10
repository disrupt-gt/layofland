import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowDown, ArrowUp, Minus } from 'lucide-react';

interface MetricCardProps {
  label: string;
  value: string | number | null;
  unit?: string;
  previousValue?: number | null;
  invertTrend?: boolean; // true = lower is better (time metrics)
}

export function MetricCard({
  label,
  value,
  unit,
  previousValue,
  invertTrend = false,
}: MetricCardProps) {
  const displayValue = value != null ? value : '—';
  const trend = getTrend(value, previousValue, invertTrend);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
        {trend && <TrendIndicator direction={trend} />}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">
          {displayValue}
          {unit && value != null && (
            <span className="ml-1 text-sm font-normal text-muted-foreground">
              {unit}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

type TrendDirection = 'up' | 'down' | 'flat';

function getTrend(
  current: string | number | null,
  previous: number | null | undefined,
  invertTrend: boolean,
): TrendDirection | null {
  if (current == null || previous == null || previous === undefined) return null;
  const curr = typeof current === 'string' ? parseFloat(current) : current;
  if (isNaN(curr)) return null;

  if (curr > previous) return invertTrend ? 'down' : 'up';
  if (curr < previous) return invertTrend ? 'up' : 'down';
  return 'flat';
}

function TrendIndicator({ direction }: { direction: TrendDirection }) {
  if (direction === 'up') {
    return <ArrowUp className="h-4 w-4 text-emerald-500" />;
  }
  if (direction === 'down') {
    return <ArrowDown className="h-4 w-4 text-rose-500" />;
  }
  return <Minus className="h-4 w-4 text-muted-foreground" />;
}
