'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface MonthlyDataPoint {
  scoring_month: string;
  avg_coding_time_hrs: number | null;
  avg_cycle_time_hrs: number | null;
  avg_lead_time_hrs: number | null;
  pr_throughput: number;
  deployment_count: number;
}

interface MonthlyChartProps {
  data: MonthlyDataPoint[];
  title?: string;
}

const METRIC_CONFIGS = [
  { key: 'avg_coding_time_hrs', label: 'Coding Time', color: '#f97316' },
  { key: 'avg_cycle_time_hrs', label: 'Cycle Time', color: '#3b82f6' },
  { key: 'avg_lead_time_hrs', label: 'Lead Time', color: '#8b5cf6' },
  { key: 'pr_throughput', label: 'PR Throughput', color: '#10b981' },
  { key: 'deployment_count', label: 'Deployments', color: '#ec4899' },
] as const;

function formatMonth(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export function MonthlyChart({ data, title = 'Monthly Trends' }: MonthlyChartProps) {
  const chartData = data
    .map((d) => ({
      month: formatMonth(d.scoring_month),
      'Coding Time': d.avg_coding_time_hrs,
      'Cycle Time': d.avg_cycle_time_hrs,
      'Lead Time': d.avg_lead_time_hrs,
      'PR Throughput': d.pr_throughput,
      Deployments: d.deployment_count,
    }))
    .reverse(); // oldest first for chart

  if (chartData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No monthly data available yet.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis
              dataKey="month"
              className="text-xs"
              tick={{ fontSize: 12 }}
            />
            <YAxis className="text-xs" tick={{ fontSize: 12 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'hsl(var(--card))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '8px',
              }}
            />
            <Legend />
            {METRIC_CONFIGS.map(({ label, color }) => (
              <Line
                key={label}
                type="monotone"
                dataKey={label}
                stroke={color}
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
