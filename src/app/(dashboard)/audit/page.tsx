"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { formatDateTime } from "@/lib/utils/dates";
import type { UserRole } from "@/types";

interface AuditRow {
  id: string;
  case_id: string | null;
  case_reference: string | null;
  event_type: string;
  event_description: string;
  actor_label: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

const PAGE_SIZE = 20;

export default function AuditPage() {
  const [search, setSearch] = useState("");
  const [eventType, setEventType] = useState("");
  const [actor, setActor] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(0);

  const filterParams = useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (eventType) params.set("event_type", eventType);
    if (actor) params.set("actor", actor);
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);
    return params;
  }, [search, eventType, actor, fromDate, toDate]);

  const listUrl = useMemo(() => {
    const params = new URLSearchParams(filterParams);
    params.set("limit", String(PAGE_SIZE));
    params.set("offset", String(page * PAGE_SIZE));
    return `/api/audit?${params.toString()}`;
  }, [filterParams, page]);

  const exportUrl = `/api/audit/export?${filterParams.toString()}`;

  const { data, loading, error, reload } = useFetchData<{
    audit_logs: AuditRow[];
    total: number;
  }>(listUrl);
  const { data: meData } = useFetchData<{ user?: { role: UserRole } }>("/api/auth/me");
  const isAdmin = meData?.user?.role === "admin";

  const logs = data?.audit_logs ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Boolean(search.trim() || eventType || actor || fromDate || toDate);

  function clearFilters() {
    setSearch("");
    setEventType("");
    setActor("");
    setFromDate("");
    setToDate("");
    setPage(0);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Audit Logs</h1>
          <p className="text-sm text-slate-600">
            Append-only chronological audit trail across cases, registers, and reviews ({total} events).
          </p>
        </div>
        {isAdmin ? (
          <a href={exportUrl}>
            <Button variant="outline" size="sm">
              <Download className="mr-2 h-4 w-4" aria-hidden="true" />
              Export CSV
            </Button>
          </a>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filter Audit Events</CardTitle>
          <CardDescription>Combine search, event type, actor, and date range</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Input
              placeholder="Search Case ID, Customer, or summary..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
            <select
              value={eventType}
              onChange={(e) => {
                setEventType(e.target.value);
                setPage(0);
              }}
              aria-label="Filter by event type"
              className="min-h-11 md:min-h-0 md:h-9 rounded-md border border-slate-200 bg-white px-3 text-base md:text-sm text-slate-700"
            >
              <option value="">All Event Types</option>
              <option value="case_created">Case Created</option>
              <option value="evidence_loaded">Evidence Loaded</option>
              <option value="claim_extraction_completed">Claims Extracted</option>
              <option value="policy_evaluated">Policy Evaluated</option>
              <option value="exception_checked">Exception Checked</option>
              <option value="decision_generated">Decision Generated</option>
              <option value="human_review_completed">Human Review Completed</option>
              <option value="simulation_executed">Simulation Executed</option>
              <option value="evidence_created">Evidence Created</option>
              <option value="evidence_verified">Evidence Updated</option>
              <option value="policy_created">Policy Created</option>
              <option value="policy_activated">Policy Activated</option>
              <option value="exception_created">Exception Created</option>
              <option value="exception_revoked">Exception Revoked</option>
              <option value="role_changed">Role Changed</option>
            </select>
            <select
              value={actor}
              onChange={(e) => {
                setActor(e.target.value);
                setPage(0);
              }}
              aria-label="Filter by actor"
              className="min-h-11 md:min-h-0 md:h-9 rounded-md border border-slate-200 bg-white px-3 text-base md:text-sm text-slate-700"
            >
              <option value="">All Actors</option>
              <option value="system">System</option>
              <option value="user">Named Users</option>
            </select>
            <Input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(0);
              }}
            />
            <Input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(0);
              }}
            />
          </div>
          {hasFilters ? (
            <div>
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear Filters
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Loading audit events..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : logs.length === 0 ? (
        <EmptyState
          title={hasFilters ? "No audit events match this filter" : "No audit events recorded yet"}
          description={
            hasFilters
              ? "Try clearing or adjusting your active filters."
              : "Evaluations, reviews, and register changes will appear here chronologically."
          }
          action={
            hasFilters ? (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <CardContent className="pt-5 space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Event</TableHead>
                  <TableHead>Case</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Summary</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((ev) => {
                  const hasMeta = ev.metadata && Object.keys(ev.metadata).length > 0;
                  return (
                    <TableRow key={ev.id}>
                      <TableCell className="whitespace-nowrap text-xs text-slate-600">
                        {formatDateTime(ev.created_at)}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold capitalize">
                        {ev.event_type.replace(/_/g, " ")}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {ev.case_id ? (
                          <Link
                            href={`/cases/${ev.case_id}`}
                            className="text-blue-950 hover:underline"
                          >
                            {ev.case_reference ?? ev.case_id.slice(0, 8)}
                          </Link>
                        ) : (
                          "Register"
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">{ev.actor_label}</TableCell>
                      <TableCell className="text-sm text-slate-700">
                        <p>{ev.event_description}</p>
                        {hasMeta ? (
                          <details className="mt-1 text-xs text-slate-600">
                            <summary className="cursor-pointer select-none hover:text-slate-900">
                              Technical details
                            </summary>
                            <pre className="mt-1 overflow-x-auto rounded bg-slate-100 p-2 font-mono text-[11px]">
                              {JSON.stringify(ev.metadata, null, 2)}
                            </pre>
                          </details>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span>
                Page {page + 1} of {totalPages} ({total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
