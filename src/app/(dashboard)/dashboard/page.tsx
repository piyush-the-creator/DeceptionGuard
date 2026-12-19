"use client";

import { useFetchData } from "@/lib/hooks/use-fetch-data";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { DecisionBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { DecisionOutcome } from "@/types";

interface DashboardData {
  counts: {
    total_cases: number;
    approve: number;
    reject: number;
    request_info: number;
    escalate: number;
    pending_reviews: number;
  };
  recent_cases: Array<{
    id: string;
    case_reference: string;
    customer_reference: string;
    category: string;
    status: string;
    created_at: string;
  }>;
  recent_decisions: Array<{
    id: string;
    case_id: string;
    outcome: DecisionOutcome;
    reason_code: string;
    created_at: string;
  }>;
}

export default function DashboardPage() {
  const { data, loading, error, reload: load } = useFetchData<DashboardData>("/api/dashboard");

  if (loading) return <LoadingState label="Loading dashboard metrics..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const { counts } = data;
  const totalDecisions =
    counts.approve + counts.reject + counts.request_info + counts.escalate;

  const distribution: Array<{ label: string; count: number; color: string }> = [
    { label: "Approve", count: counts.approve, color: "bg-green-600" },
    { label: "Reject", count: counts.reject, color: "bg-red-600" },
    { label: "Request Info", count: counts.request_info, color: "bg-amber-500" },
    { label: "Escalate", count: counts.escalate, color: "bg-purple-600" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Overview</h1>
          <p className="text-sm text-slate-500">
            Monitor case evaluations and deterministic decision activity.
          </p>
        </div>
        <Link href="/evaluate">
          <Button className="bg-blue-950 text-white hover:bg-blue-900">
            Evaluate New Request
          </Button>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Cases</CardDescription>
            <CardTitle className="text-2xl">{counts.total_cases}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Approved Cases</CardDescription>
            <CardTitle className="text-2xl text-green-700">{counts.approve}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Rejected Cases</CardDescription>
            <CardTitle className="text-2xl text-red-700">{counts.reject}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending Reviews</CardDescription>
            <CardTitle className="text-2xl text-amber-700">
              {counts.pending_reviews}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Decision Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>Decision Distribution</CardTitle>
          <CardDescription>
            Breakdown of real evaluated decisions ({totalDecisions} total)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {distribution.map((item) => {
            const pct = totalDecisions > 0 ? Math.round((item.count / totalDecisions) * 100) : 0;
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-700">
                  <span>{item.label}</span>
                  <span>
                    {item.count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full ${item.color}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Recent Cases & Decisions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Cases</CardTitle>
          </CardHeader>
          <CardContent>
            {data.recent_cases.length === 0 ? (
              <EmptyState
                title="No cases yet"
                description="Submit a customer request to run an evidence-driven evaluation."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Case</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recent_cases.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">
                        <Link
                          href={`/cases/${c.id}`}
                          className="text-blue-950 hover:underline"
                        >
                          {c.case_reference}
                        </Link>
                      </TableCell>
                      <TableCell>{c.customer_reference}</TableCell>
                      <TableCell className="capitalize">{c.status.replace("_", " ")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Decisions</CardTitle>
          </CardHeader>
          <CardContent>
            {data.recent_decisions.length === 0 ? (
              <EmptyState
                title="No evaluations yet"
                description="Evaluated cases will appear here with outcome badges and reason codes."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Outcome</TableHead>
                    <TableHead>Reason Code</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recent_decisions.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell>
                        <DecisionBadge outcome={d.outcome} />
                      </TableCell>
                      <TableCell className="font-mono text-xs">{d.reason_code}</TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {new Date(d.created_at).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
