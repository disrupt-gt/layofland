import Link from 'next/link';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Building2, GitBranch, Users } from 'lucide-react';
import type { Venture } from '@/lib/api/ventures';

interface VentureCardProps {
  venture: Venture;
}

function fmtValue(val: number | null | undefined): string {
  if (val == null) return '--';
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

export function VentureCard({ venture }: VentureCardProps) {
  const scores = venture.latest_scores;

  return (
    <Link href={`/ventures/${venture.slug}`} className="block">
      <Card className="transition-shadow hover:shadow-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-muted-foreground" />
            {venture.name}
          </CardTitle>
          <CardDescription>{venture.github_org}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Repo & engineer counts */}
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <GitBranch className="h-4 w-4" />
              {venture.repo_count ?? 0} repos
            </span>
            <span className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              {venture.engineer_count ?? 0} engineers
            </span>
          </div>

          {/* Latest metric values */}
          {scores ? (
            <div className="grid grid-cols-5 gap-2">
              <MetricBadge label="Coding" value={fmtValue(scores.avg_coding_time_hrs)} unit="h" />
              <MetricBadge label="Cycle" value={fmtValue(scores.avg_cycle_time_hrs)} unit="h" />
              <MetricBadge label="Lead" value={fmtValue(scores.avg_lead_time_hrs)} unit="h" />
              <MetricBadge label="PRs" value={fmtValue(scores.pr_throughput)} />
              <MetricBadge label="Deploys" value={fmtValue(scores.deployment_count)} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No metrics available yet.</p>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}

function MetricBadge({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <Badge variant="secondary" className="text-xs tabular-nums">
        {value}
        {unit && <span className="ml-0.5 text-muted-foreground">{unit}</span>}
      </Badge>
    </div>
  );
}
