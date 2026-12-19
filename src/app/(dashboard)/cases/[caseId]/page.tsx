"use client";

import { useParams } from "next/navigation";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { DecisionAuditTimeline } from "@/components/decisions/audit-timeline";
import type { AuditEvent, CaseRecord } from "@/types";

export default function CaseDetailPage() {
  const params = useParams<{ caseId: string }>();
  const caseId = params?.caseId;
  const {
    data: caseJson,
    loading,
    error,
    reload: load,
  } = useFetchData<{ case: CaseRecord }>(caseId ? `/api/cases/${caseId}` : null);
  const { data: auditJson } = useFetchData<{ audit_logs: AuditEvent[] }>(
    caseId ? `/api/audit/${caseId}` : null,
  );

  const caseData = caseJson?.case ?? null;
  const auditLogs = auditJson?.audit_logs ?? [];

  if (loading) return <LoadingState label="Loading case details..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!caseData) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">
          {caseData.case_reference}
        </h1>
        <p className="text-sm text-slate-500">
          Customer: {caseData.customer_reference} · Category: {caseData.category} · Status:{" "}
          <span className="capitalize">{caseData.status.replace("_", " ")}</span>
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Original Customer Statement (Untrusted Claim)</CardTitle>
          <CardDescription>
            Submitted {new Date(caseData.created_at).toLocaleString()}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <blockquote className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800">
            {caseData.customer_message}
          </blockquote>
        </CardContent>
      </Card>

      <DecisionAuditTimeline events={auditLogs} />
    </div>
  );
}
