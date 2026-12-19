"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { DecisionBadge, EvidenceStatusBadge } from "@/components/shared/status-badge";
import { DemoBadge, isDemoReference } from "@/components/shared/demo-badge";
import { DecisionAuditTimeline } from "@/components/decisions/audit-timeline";
import { formatDateTime } from "@/lib/utils/dates";
import type { AuditEvent, CaseRecord, DecisionRecord, EvidenceRecord, UserRole } from "@/types";

interface CaseDetailResponse {
  case: CaseRecord;
  latest_decision: DecisionRecord | null;
  policy: { policy_code: string; name: string; version: number; status: string } | null;
  evidence_records: EvidenceRecord[];
}

export default function CaseDetailPage() {
  const params = useParams<{ caseId: string }>();
  const caseId = params?.caseId;
  const {
    data: caseJson,
    loading,
    error,
    reload: reloadCase,
  } = useFetchData<CaseDetailResponse>(caseId ? `/api/cases/${caseId}` : null);
  const { data: auditJson, reload: reloadAudit } = useFetchData<{ audit_logs: AuditEvent[] }>(
    caseId ? `/api/audit/${caseId}` : null,
  );
  const { data: meData } = useFetchData<{ user?: { role: UserRole } }>("/api/auth/me");

  const [reviewNote, setReviewNote] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const caseData = caseJson?.case ?? null;
  const latestDecision = caseJson?.latest_decision ?? null;
  const policy = caseJson?.policy ?? null;
  const evidenceRecords = caseJson?.evidence_records ?? [];
  const auditLogs = auditJson?.audit_logs ?? [];
  const userRole = meData?.user?.role ?? "viewer";
  const canReview = userRole === "admin" || userRole === "reviewer";

  async function handleReview(outcome: "approve" | "reject" | "escalate") {
    if (!caseData) return;
    setReviewError(null);
    setReviewing(true);
    try {
      const res = await fetch(`/api/cases/${caseData.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outcome, note: reviewNote }),
      });
      const json = await res.json();
      if (!res.ok) {
        setReviewError(json?.error?.message ?? "Unable to submit review.");
        return;
      }
      setReviewNote("");
      reloadCase();
      reloadAudit();
    } catch {
      setReviewError("Network error while submitting review.");
    } finally {
      setReviewing(false);
    }
  }

  if (loading) return <LoadingState label="Loading case details..." />;
  if (error) return <ErrorState message={error} onRetry={reloadCase} />;
  if (!caseData) return null;

  const decidedByHuman = latestDecision?.engine_version?.startsWith("human-review");

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/cases"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-950 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Cases
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            {caseData.case_reference}
          </h1>
          {isDemoReference(caseData.case_reference) ? <DemoBadge /> : null}
        </div>
        <p className="text-sm text-slate-600">
          Customer: {caseData.customer_reference} · Category: {caseData.category} · Status:{" "}
          <span className="font-medium capitalize text-slate-800">
            {caseData.status.replace("_", " ")}
          </span>
        </p>
      </div>

      {/* Decision Summary Panel */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Decision Outcome</CardTitle>
            {latestDecision ? (
              <DecisionBadge outcome={latestDecision.outcome} />
            ) : (
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                Not yet evaluated
              </span>
            )}
          </div>
          {latestDecision ? (
            <CardDescription>
              Reason Code: <span className="font-mono">{latestDecision.reason_code}</span> · Policy:{" "}
              {policy ? `${policy.policy_code} (v${policy.version})` : `v${latestDecision.policy_version}`}{" "}
              · Decided by:{" "}
              {decidedByHuman ? "Human Reviewer" : "Deterministic Engine"} on{" "}
              {formatDateTime(latestDecision.created_at)}
            </CardDescription>
          ) : (
            <CardDescription>
              This case is awaiting evaluation or manual review.
            </CardDescription>
          )}
        </CardHeader>
        {latestDecision ? (
          <CardContent className="space-y-3 text-sm">
            <p className="text-slate-700">{latestDecision.explanation}</p>
            {Array.isArray(latestDecision.missing_fields) &&
            latestDecision.missing_fields.length > 0 ? (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900">
                <span className="font-medium">Missing Information: </span>
                {latestDecision.missing_fields.join(", ")}
              </div>
            ) : null}
          </CardContent>
        ) : null}
      </Card>

      {/* Human Review Action Panel (for Admin / Reviewer on non-completed cases) */}
      {canReview && caseData.status !== "completed" ? (
        <Card className="border-amber-200">
          <CardHeader>
            <CardTitle>Human Review Action</CardTitle>
            <CardDescription>
              Record an authorized review decision. Completed decisions are immutable and logged to the audit trail.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {reviewError ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
              >
                {reviewError}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="review_note" className="text-sm font-medium text-slate-700">
                Review Rationale (required)
              </label>
              <Textarea
                id="review_note"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Explain the basis for approving, rejecting, or keeping this case escalated..."
              />
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button
                type="button"
                disabled={reviewing || reviewNote.trim().length < 3}
                onClick={() => handleReview("approve")}
                className="bg-green-700 text-white hover:bg-green-800"
              >
                {reviewing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Approve Case
              </Button>
              <Button
                type="button"
                disabled={reviewing || reviewNote.trim().length < 3}
                onClick={() => handleReview("reject")}
                className="bg-red-700 text-white hover:bg-red-800"
              >
                Reject Case
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={reviewing || reviewNote.trim().length < 3}
                onClick={() => handleReview("escalate")}
              >
                Keep Escalated
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Evidence & Trust Ledger */}
      <Card>
        <CardHeader>
          <CardTitle>Evidence &amp; Verification Ledger</CardTitle>
          <CardDescription>
            Authoritative and contextual records evaluated for this case
          </CardDescription>
        </CardHeader>
        <CardContent>
          {evidenceRecords.length === 0 ? (
            <p className="text-sm text-slate-500">
              No linked evidence records found for this case.
            </p>
          ) : (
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
                {evidenceRecords.map((ev) => (
                  <TableRow key={ev.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {ev.evidence_code}
                    </TableCell>
                    <TableCell>{ev.title}</TableCell>
                    <TableCell className="capitalize">
                      {ev.source_type.replace(/_/g, " ")}
                    </TableCell>
                    <TableCell className="capitalize">
                      {ev.authority_level.replace(/_/g, " ")}
                    </TableCell>
                    <TableCell>
                      <EvidenceStatusBadge status={ev.verification_status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Original Customer Statement (Untrusted Claim)</CardTitle>
          <CardDescription>
            Submitted {formatDateTime(caseData.created_at)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <blockquote className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800">
            {caseData.customer_message}
          </blockquote>
        </CardContent>
      </Card>

      <DecisionAuditTimeline events={auditLogs} caseStatus={caseData.status} />
    </div>
  );
}
