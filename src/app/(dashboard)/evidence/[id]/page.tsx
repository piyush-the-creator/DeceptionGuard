"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { DecisionBadge, EvidenceStatusBadge } from "@/components/shared/status-badge";
import { DemoBadge, isDemoReference } from "@/components/shared/demo-badge";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { formatDateTime } from "@/lib/utils/dates";
import type { DecisionOutcome, EvidenceRecord, EvidenceStatus, UserRole } from "@/types";

interface EvidenceDetailResponse {
  evidence: EvidenceRecord;
  referencing_decisions: Array<{
    id: string;
    case_id: string;
    outcome: DecisionOutcome;
    reason_code: string;
    created_at: string;
  }>;
}

export default function EvidenceDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { data, loading, error, reload } = useFetchData<EvidenceDetailResponse>(
    id ? `/api/evidence/${id}` : null,
  );
  const { data: meData } = useFetchData<{ user?: { role: UserRole } }>("/api/auth/me");
  const isAdmin = meData?.user?.role === "admin";

  const [editTitle, setEditTitle] = useState<string | null>(null);
  const [editContent, setEditContent] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<EvidenceStatus | null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (loading) return <LoadingState label="Loading evidence details..." />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data?.evidence) return null;

  const ev = data.evidence;
  const refs = data.referencing_decisions ?? [];

  async function handleSave(targetStatus?: EvidenceStatus) {
    setSaveError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/evidence/${ev.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle ?? ev.title,
          content: editContent ?? ev.content,
          verification_status: targetStatus ?? editStatus ?? ev.verification_status,
          reason: reason.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSaveError(json?.error?.message ?? "Unable to update evidence.");
        return;
      }
      setEditTitle(null);
      setEditContent(null);
      setEditStatus(null);
      setReason("");
      reload();
    } catch {
      setSaveError("Network error while updating evidence.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/evidence"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-950 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Evidence Library
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-950">
            {ev.evidence_code}
          </h1>
          {isDemoReference(ev.evidence_code) ? <DemoBadge /> : null}
          <EvidenceStatusBadge status={ev.verification_status} />
        </div>
        <p className="text-sm text-slate-600">{ev.title}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Evidence Metadata</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <span className="font-medium text-slate-600">Source Type: </span>
            <span className="capitalize">{ev.source_type.replace(/_/g, " ")}</span>
          </div>
          <div>
            <span className="font-medium text-slate-600">Authority Level: </span>
            <span className="capitalize">{ev.authority_level.replace(/_/g, " ")}</span>
          </div>
          <div>
            <span className="font-medium text-slate-600">Effective From: </span>
            <span>{formatDateTime(ev.effective_from)}</span>
          </div>
          <div>
            <span className="font-medium text-slate-600">Effective Until: </span>
            <span>{formatDateTime(ev.effective_until)}</span>
          </div>
          <div className="sm:col-span-2">
            <span className="font-medium text-slate-600">Content: </span>
            <p className="mt-1 rounded-md border border-slate-200 bg-slate-50 p-3 text-slate-800">
              {ev.content}
            </p>
          </div>
        </CardContent>
      </Card>

      {isAdmin ? (
        <Card>
          <CardHeader>
            <CardTitle>Admin Controls (Edit / Supersede)</CardTitle>
            <CardDescription>
              Evidence is never hard-deleted so past decisions remain reproducible.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {saveError ? (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {saveError}
              </div>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Title</label>
                <Input
                  value={editTitle ?? ev.title}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Status</label>
                <select
                  value={editStatus ?? ev.verification_status}
                  onChange={(e) => setEditStatus(e.target.value as EvidenceStatus)}
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800"
                >
                  <option value="verified">Verified</option>
                  <option value="unverified">Unverified</option>
                  <option value="superseded">Superseded</option>
                  <option value="expired">Expired</option>
                  <option value="invalid">Invalid</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Content</label>
              <Textarea
                value={editContent ?? ev.content}
                onChange={(e) => setEditContent(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Change Note (optional)</label>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for verification or supersession..."
              />
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button
                type="button"
                disabled={saving}
                onClick={() => handleSave()}
                className="bg-blue-950 text-white hover:bg-blue-900"
              >
                {saving ? "Saving..." : "Save Changes"}
              </Button>
              {ev.verification_status !== "superseded" ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => handleSave("superseded")}
                >
                  Mark Superseded
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Referencing Decisions</CardTitle>
        </CardHeader>
        <CardContent>
          {refs.length === 0 ? (
            <p className="text-sm text-slate-600">Not referenced by any evaluated decision yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {refs.map((d) => (
                <li
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <DecisionBadge outcome={d.outcome} />
                    <span className="font-mono text-xs">{d.reason_code}</span>
                  </div>
                  <Link
                    href={`/cases/${d.case_id}`}
                    className="text-xs font-medium text-blue-950 hover:underline"
                  >
                    Open Case →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
