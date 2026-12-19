"use client";

import { useMemo, useState } from "react";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { EvidenceStatusBadge } from "@/components/shared/status-badge";
import type { EvidenceRecord } from "@/types";

export default function EvidencePage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const url = useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (statusFilter) params.set("status", statusFilter);
    return `/api/evidence?${params.toString()}`;
  }, [search, statusFilter]);

  const { data, loading, error, reload: load } = useFetchData<{ evidence: EvidenceRecord[] }>(url);
  const records = data?.evidence ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">Evidence Library</h1>
        <p className="text-sm text-slate-500">
          Inspect authoritative records, source authority, and verification status.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filter Evidence</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Input
            className="flex-1 min-w-[220px]"
            placeholder="Search by Evidence Code or Title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by verification status"
          >
            <option value="">All Statuses</option>
            <option value="verified">Verified</option>
            <option value="unverified">Unverified</option>
            <option value="not_found">Not Found</option>
            <option value="source_unavailable">Source Unavailable</option>
            <option value="contradicted">Contradicted</option>
            <option value="superseded">Superseded</option>
            <option value="expired">Expired</option>
            <option value="invalid">Invalid</option>
          </select>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Loading evidence records..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : records.length === 0 ? (
        <EmptyState
          title="No evidence records found"
          description="Seed or add evidence records to inspect their authority and verification status."
        />
      ) : (
        <Card>
          <CardContent className="pt-5">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Evidence ID</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Source Type</TableHead>
                  <TableHead>Authority</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {r.evidence_code}
                    </TableCell>
                    <TableCell>{r.title}</TableCell>
                    <TableCell className="capitalize">
                      {r.source_type.replace(/_/g, " ")}
                    </TableCell>
                    <TableCell className="capitalize">
                      {r.authority_level.replace(/_/g, " ")}
                    </TableCell>
                    <TableCell>
                      <EvidenceStatusBadge status={r.verification_status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
