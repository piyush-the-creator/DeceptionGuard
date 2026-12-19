"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import type { AuditEvent } from "@/types";

export default function AuditPage() {
  const [caseId, setCaseId] = useState("");
  const [logs, setLogs] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!caseId.trim()) return;
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const res = await fetch(`/api/audit/${encodeURIComponent(caseId.trim())}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Failed to load audit logs.");
        setLogs([]);
        return;
      }
      setLogs(json.audit_logs ?? []);
    } catch {
      setError("Network error while loading audit logs.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">Audit Logs</h1>
        <p className="text-sm text-slate-500">
          Append-only chronological audit trail for evaluated cases.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Lookup Case Audit Trail</CardTitle>
          <CardDescription>Enter a Case ID or Case Reference (e.g., CASE-DEMO-101)</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSearch} className="flex flex-wrap gap-3">
            <Input
              className="flex-1 min-w-[220px]"
              placeholder="CASE-DEMO-101 or UUID..."
              value={caseId}
              onChange={(e) => setCaseId(e.target.value)}
            />
            <Button type="submit" className="bg-blue-950 text-white hover:bg-blue-900">
              Load Audit Trail
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Loading audit events..." />
      ) : error ? (
        <ErrorState message={error} />
      ) : searched && logs.length === 0 ? (
        <EmptyState
          title="No audit events found"
          description="No audit entries exist for this case yet."
        />
      ) : logs.length > 0 ? (
        <Card>
          <CardContent className="pt-5">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((ev) => (
                  <TableRow key={ev.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {ev.event_type}
                    </TableCell>
                    <TableCell>{ev.event_description}</TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {new Date(ev.created_at).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
