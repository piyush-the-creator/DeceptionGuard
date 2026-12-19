"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { DecisionBadge } from "@/components/shared/status-badge";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { formatDate, formatDateTime } from "@/lib/utils/dates";
import type { DecisionOutcome, PolicyDefinition, UserRole } from "@/types";

interface PolicyDetailResponse {
  policy: PolicyDefinition;
  version_history: Array<{
    id: string;
    policy_code: string;
    version: number;
    status: string;
    effective_from: string;
  }>;
  referencing_decisions: Array<{
    id: string;
    case_id: string;
    outcome: DecisionOutcome;
    reason_code: string;
    created_at: string;
  }>;
}

export default function PolicyDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { data, loading, error, reload } = useFetchData<PolicyDetailResponse>(
    id ? `/api/policies/${id}` : null,
  );
  const { data: meData } = useFetchData<{ user?: { role: UserRole } }>("/api/auth/me");
  const isAdmin = meData?.user?.role === "admin";
  const [updating, setUpdating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading) return <LoadingState label="Loading policy details..." />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data?.policy) return null;

  const pol = data.policy;

  async function handleActivate() {
    setActionError(null);
    setUpdating(true);
    try {
      const res = await fetch(`/api/policies/${pol.id}/activate`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json?.error?.message ?? "Unable to activate policy.");
        return;
      }
      reload();
    } catch {
      setActionError("Network error while activating policy.");
    } finally {
      setUpdating(false);
    }
  }

  async function handleDeactivate() {
    setActionError(null);
    setUpdating(true);
    try {
      const res = await fetch(`/api/policies/${pol.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "archived" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json?.error?.message ?? "Unable to archive policy.");
        return;
      }
      reload();
    } catch {
      setActionError("Network error while archiving policy.");
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/policies"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-950 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Policies
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-950">
            {pol.policy_code} (v{pol.version})
          </h1>
          <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-800">
            {pol.status}
          </span>
        </div>
        <p className="text-sm text-slate-600">{pol.name}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Policy Specification &amp; Rules</CardTitle>
          <CardDescription>
            Effective from {formatDateTime(pol.effective_from)}
            {pol.effective_until ? ` until ${formatDateTime(pol.effective_until)}` : ""}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {pol.description ? <p className="text-slate-700">{pol.description}</p> : null}
          <div className="space-y-2">
            <h4 className="font-medium text-slate-900">Deterministic Rules</h4>
            <ul className="space-y-2">
              {(pol.rules_json ?? []).map((rule) => (
                <li
                  key={rule.rule_id}
                  className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800"
                >
                  {rule.rule_id}: {rule.field} {rule.operator} {JSON.stringify(rule.value)} →{" "}
                  {rule.result}
                </li>
              ))}
            </ul>
          </div>

          {isAdmin ? (
            <div className="space-y-3 border-t border-slate-100 pt-4">
              {actionError ? (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {actionError}
                </div>
              ) : null}
              <div className="flex flex-wrap gap-2.5">
                {pol.status === "draft" ? (
                  <Button
                    disabled={updating}
                    onClick={handleActivate}
                    className="bg-blue-950 text-white hover:bg-blue-900"
                  >
                    Activate Policy Version
                  </Button>
                ) : null}
                {pol.status === "active" || pol.status === "draft" ? (
                  <Button variant="outline" disabled={updating} onClick={handleDeactivate}>
                    Deactivate (Archive)
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Version History ({pol.policy_code})</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {data.version_history.map((v) => (
                <li
                  key={v.id}
                  className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2"
                >
                  <div>
                    <Link
                      href={`/policies/${v.id}`}
                      className="font-mono text-xs font-semibold text-blue-950 hover:underline"
                    >
                      v{v.version}
                    </Link>{" "}
                    <span className="text-xs capitalize text-slate-600">({v.status})</span>
                  </div>
                  <span className="text-xs text-slate-600">{formatDate(v.effective_from)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Referencing Decisions</CardTitle>
          </CardHeader>
          <CardContent>
            {data.referencing_decisions.length === 0 ? (
              <p className="text-sm text-slate-600">Not referenced by any evaluated decision yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {data.referencing_decisions.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2"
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
    </div>
  );
}
