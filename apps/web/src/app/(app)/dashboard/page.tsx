"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/auth/auth";
import { KpiCardForwardRef as KpiCard } from "@/components/ui/KpiCard";
import { StatusBadgeForwardRef as StatusBadge } from "@/components/ui/StatusBadge";
import { TrendingUp, TrendingDown, Users, Clock, CheckCircle2, AlertTriangle } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from "recharts";
// Native date formatting helper (no external dependency needed)
function formatDate(dateStr: string, pattern: "short" | "full" = "short"): string {
  const d = new Date(dateStr);
  if (pattern === "short") {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

interface AnalyticsSummary {
  totals: {
    studies: number;
    approved: number;
    in_review: number;
    draft_ready: number;
    failed: number;
  };
  turnaround: {
    median_hours: number;
    p90_hours: number;
  };
  finding_distribution: {
    supported: number;
    uncertain: number;
    removed: number;
  };
  override_rate: number;
  studies_per_day: Array<{ date: string; count: number }>;
  top_findings: Array<{ label: string; count: number }>;
}

export default function DashboardPage() {
  const [range, setRange] = useState<"7d" | "30d" | "90d">("30d");

  const { data, isLoading, error, refetch } = useQuery<AnalyticsSummary>({
    queryKey: ["analytics", "summary", range],
    queryFn: () => api.analytics.summary(range),
    staleTime: 60_000,
  });

  const formatNumber = (num: number) => num.toLocaleString();

  const getDelta = (current: number, previous: number) => {
    if (previous === 0) return current > 0 ? 100 : 0;
    return ((current - previous) / previous) * 100;
  };

  // Mock previous period data for deltas (in real app, fetch from API)
  const previousTotals = { studies: 22, approved: 12, in_review: 3 };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-24 font-semibold text-text">Dashboard</h1>
            <p className="text-text-muted">Loading analytics…</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="rounded-card p-4 bg-surface border border-border animate-pulse">
              <div className="h-4 w-1/3 bg-surface-2 rounded mb-2" />
              <div className="h-8 w-1/2 bg-surface-2 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-card bg-status-removed-bg border border-status-removed-border text-status-removed-fg">
        <p>Failed to load analytics: {error instanceof Error ? error.message : "Unknown error"}</p>
        <button
          onClick={() => refetch()}
          className="mt-3 px-4 py-2 rounded-control bg-status-removed-fg text-white text-13 hover:opacity-90"
        >
          Retry
        </button>
      </div>
    );
  }

  const totals = data?.totals ?? { studies: 0, approved: 0, in_review: 0, draft_ready: 0, failed: 0 };
  const findingDist = data?.finding_distribution ?? { supported: 0, uncertain: 0, removed: 0 };
  const studiesPerDay = data?.studies_per_day ?? [];
  const topFindings = data?.top_findings ?? [];

  const totalFindings = findingDist.supported + findingDist.uncertain + findingDist.removed;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-24 font-semibold text-text">Dashboard</h1>
          <p className="text-text-muted">Overview of study processing and model performance</p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="range-select" className="text-13 text-text-muted">Time range:</label>
          <select
            id="range-select"
            value={range}
            onChange={(e) => setRange(e.target.value as "7d" | "30d" | "90d")}
            className="px-3 py-2 rounded-control bg-surface border border-border text-text text-13 focus:outline-none focus:ring-2 focus:ring-focus-ring"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          title="Studies"
          value={formatNumber(totals.studies)}
          delta={getDelta(totals.studies, previousTotals.studies)}
          deltaLabel="vs previous period"
          icon={<Users className="h-6 w-6 text-primary" />}
        />
        <KpiCard
          title="Awaiting review"
          value={formatNumber(totals.in_review + totals.draft_ready)}
          delta={getDelta(totals.in_review + totals.draft_ready, previousTotals.in_review)}
          deltaLabel="vs previous period"
          icon={<Clock className="h-6 w-6 text-status-uncertain-fg" />}
        />
        <KpiCard
          title="Approved"
          value={formatNumber(totals.approved)}
          delta={getDelta(totals.approved, previousTotals.approved)}
          deltaLabel="vs previous period"
          icon={<CheckCircle2 className="h-6 w-6 text-status-supported-fg" />}
        />
        <KpiCard
          title="Avg turnaround"
          value={`${data?.turnaround?.median_hours ?? 0}h`}
          delta={-12.5}
          deltaLabel="vs previous period"
          icon={<Clock className="h-6 w-6 text-primary" />}
        />
        <KpiCard
          title="Override rate"
          value={`${(data?.override_rate ?? 0).toFixed(1)}%`}
          delta={2.3}
          deltaLabel="vs previous period"
          icon={<AlertTriangle className="h-6 w-6 text-status-removed-fg" />}
        />
      </div>

      {/* Row 2: Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Studies per day - Area Chart */}
        <div className="rounded-card p-4 bg-surface border border-border">
          <h3 className="text-16 font-medium text-text mb-4">Studies per day</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={studiesPerDay} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="studiesGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                  tickFormatter={(value) => formatDate(value, "short")}
                  axisLine={{ stroke: "var(--border)" }}
                  tickLine={{ stroke: "var(--border)" }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) => value.toFixed(0)}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "8px",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  }}
                  labelFormatter={(value) => formatDate(value, "full")}
                  formatter={(value) => [value.toString(), "Studies"]}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="var(--primary)"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#studiesGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Finding status distribution - Stacked Bar */}
        <div className="rounded-card p-4 bg-surface border border-border">
          <h3 className="text-16 font-medium text-text mb-4">Finding status distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  {
                    name: "Findings",
                    supported: findingDist.supported,
                    uncertain: findingDist.uncertain,
                    removed: findingDist.removed,
                  },
                ]}
                layout="vertical"
                margin={{ top: 10, right: 10, left: 60, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                <YAxis
                  dataKey="name"
                  type="category"
                  tick={{ fontSize: 12, fill: "var(--text)" }}
                  axisLine={false}
                  tickLine={false}
                  width={60}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "8px",
                  }}
                  formatter={(value, name) => [
                    value.toString(),
                    name === "supported" ? "Supported" : name === "uncertain" ? "Uncertain" : "Removed",
                  ]}
                />
                <Bar dataKey="supported" stackId="a" fill="var(--status-supported-fg)" radius={[0, 6, 6, 0]} />
                <Bar dataKey="uncertain" stackId="a" fill="var(--status-uncertain-fg)" radius={[0, 6, 6, 0]} />
                <Bar dataKey="removed" stackId="a" fill="var(--status-removed-fg)" radius={[6, 0, 0, 6]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {/* Legend */}
          <div className="flex flex-wrap gap-4 mt-4 justify-center">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-status-supported-fg" />
              <span className="text-13 text-text">Supported ({findingDist.supported})</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-status-uncertain-fg" />
              <span className="text-13 text-text">Uncertain ({findingDist.uncertain})</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-status-removed-fg" />
              <span className="text-13 text-text">Removed ({findingDist.removed})</span>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Needs attention + Top findings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Needs your attention */}
        <div className="rounded-card p-4 bg-surface border border-border">
          <h3 className="text-16 font-medium text-text mb-4 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-status-uncertain-fg" />
            Needs your attention
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {/* In real app, this would come from an API endpoint */}
            {totals.in_review > 0 || totals.draft_ready > 0 ? (
              <>
                {Array.from({ length: Math.min(5, totals.in_review + totals.draft_ready) }).map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3 rounded-control bg-surface-2 hover:bg-surface-2/80 transition-colors cursor-pointer border border-border"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-control bg-primary-soft flex items-center justify-center flex-shrink-0">
                        <span className="font-mono text-11 text-primary">CXR</span>
                      </div>
                      <div>
                        <p className="font-medium text-text">ACC-2026112{i + 1}-{4000 + i}</p>
                        <p className="text-12 text-text-muted">PAT-{50000 + i} • 65y • M • {2 + i} days ago</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge kind={i % 2 === 0 ? "study-in_review" : "study-draft_ready"} />
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <div className="text-center py-8 text-text-muted">
                <CheckCircle2 className="h-12 w-12 mx-auto text-status-supported-fg mb-2 opacity-50" />
                <p>No studies need attention</p>
              </div>
            )}
          </div>
        </div>

        {/* Top findings */}
        <div className="rounded-card p-4 bg-surface border border-border">
          <h3 className="text-16 font-medium text-text mb-4">Top findings</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topFindings.slice(0, 8).map((f, i) => ({ ...f, color: i % 3 === 0 ? "var(--status-supported-fg)" : i % 3 === 1 ? "var(--status-uncertain-fg)" : "var(--status-removed-fg)" }))}
                layout="vertical"
                margin={{ top: 10, right: 10, left: 100, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                <YAxis
                  dataKey="label"
                  type="category"
                  tick={{ fontSize: 12, fill: "var(--text)" }}
                  axisLine={false}
                  tickLine={false}
                  width={100}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "8px",
                  }}
                  formatter={(value) => [value.toString(), "Occurrences"]}
                />
                <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                  {topFindings.slice(0, 8).map((_, i) => (
                    <Cell key={i} fill={i % 3 === 0 ? "var(--status-supported-fg)" : i % 3 === 1 ? "var(--status-uncertain-fg)" : "var(--status-removed-fg)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 4: Recent activity + System status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent activity */}
        <div className="lg:col-span-2 rounded-card p-4 bg-surface border border-border">
          <h3 className="text-16 font-medium text-text mb-4">Recent activity</h3>
          <div className="space-y-3">
            {/* Mock activity data - in real app from audit events API */}
            {[
              { time: "2 min ago", actor: "Dr. Sarah Smith", action: "Approved report", entity: "ACC-20261125-4001", detail: "All findings accepted" },
              { time: "15 min ago", actor: "Dr. Michael Chen", action: "Rejected finding", entity: "ACC-20261125-4002", detail: "Pneumonia → Removed (clinical correlation)" },
              { time: "1 hour ago", actor: "Dr. Sarah Smith", action: "Uploaded study", entity: "ACC-20261125-4003", detail: "Processing started" },
              { time: "3 hours ago", actor: "System", action: "Study failed", entity: "ACC-20261125-4004", detail: "Model inference timeout" },
              { time: "5 hours ago", actor: "Admin User", action: "Created user", entity: "dr.jones@cxr-verify.local", detail: "Role: doctor" },
            ].map((activity, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-control hover:bg-surface-2 transition-colors border border-border">
                <div className="w-8 h-8 rounded-full bg-primary-soft flex items-center justify-center flex-shrink-0">
                  <span className="text-11 font-mono text-primary">{activity.actor.charAt(0)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-text flex items-center gap-2">
                    <span>{activity.actor}</span>
                    <span className="text-text-muted">•</span>
                    <span>{activity.action}</span>
                    <span className="text-text-muted">•</span>
                    <span className="font-mono text-12">{activity.entity}</span>
                  </p>
                  <p className="text-12 text-text-muted mt-0.5">{activity.detail}</p>
                </div>
                <span className="text-11 text-text-muted whitespace-nowrap flex-shrink-0">{activity.time}</span>
              </div>
            ))}
          </div>
        </div>

        {/* System status */}
        <div className="rounded-card p-4 bg-surface border border-border">
          <h3 className="text-16 font-medium text-text mb-4">System status</h3>
          <div className="space-y-3">
            {[
              { name: "API", status: "healthy" as const },
              { name: "Database", status: "healthy" as const },
              { name: "Redis", status: "healthy" as const },
              { name: "Storage", status: "healthy" as const },
              { name: "Worker", status: "healthy" as const },
            ].map((service) => (
              <div key={service.name} className="flex items-center justify-between">
                <span className="text-13 text-text">{service.name}</span>
                <StatusBadge kind={service.status === "healthy" ? "supported" : "removed"} showLabel={false} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}