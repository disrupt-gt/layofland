import { MetricCard } from './metric-card';

interface MetricsData {
  avg_coding_time_hrs: number | null;
  avg_cycle_time_hrs: number | null;
  avg_lead_time_hrs: number | null;
  pr_throughput: number;
  deployment_count: number;
}

interface MetricsGridProps {
  current: MetricsData;
  previous?: MetricsData | null;
}

function fmt(val: number | null): string | null {
  if (val == null) return null;
  return val.toFixed(1);
}

export function MetricsGrid({ current, previous }: MetricsGridProps) {
  return (
    <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
      <MetricCard
        label="Coding Time"
        value={fmt(current.avg_coding_time_hrs)}
        unit="hrs"
        previousValue={previous?.avg_coding_time_hrs}
        invertTrend
      />
      <MetricCard
        label="PR Cycle Time"
        value={fmt(current.avg_cycle_time_hrs)}
        unit="hrs"
        previousValue={previous?.avg_cycle_time_hrs}
        invertTrend
      />
      <MetricCard
        label="PR Lead Time"
        value={fmt(current.avg_lead_time_hrs)}
        unit="hrs"
        previousValue={previous?.avg_lead_time_hrs}
        invertTrend
      />
      <MetricCard
        label="PR Throughput"
        value={current.pr_throughput}
        unit="PRs"
        previousValue={previous?.pr_throughput}
      />
      <MetricCard
        label="Deployments"
        value={current.deployment_count}
        previousValue={previous?.deployment_count}
      />
    </div>
  );
}
