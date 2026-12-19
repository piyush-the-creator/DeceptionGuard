"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { formatDateTime } from "@/lib/utils/dates";
import type { ExceptionRecord, UserRole } from "@/types";

interface ExceptionDetailResponse {
  exception: ExceptionRecord;
  related_case: {
    id: string;
    case_reference: string;
    customer_reference: string;
    status: string;
  } | null;
}

export default function ExceptionDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { data, loading, error, reload } = useFetchData<ExceptionDetailResponse>(
    id ? `/api/exceptions/${id}` : null,
  );
  const { data: meData } = useFetchData<{ user?: { role: UserRole } }>("/api/auth/me");
  const canManage =
    meData?.user?.role === "admin" || meData?.user?.role === "reviewer";

  const [reason, setReason] = useState("");
  const [updating, setUpdating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading) return <LoadingState label="Loading exception details..." />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data?.exception) return null;

  const ex = data.exception;

  async function handleRevoke() {
    setActionError(null);
    setUpdating(true);
    try {
      const res = await fetch(`/api/exceptions/${ex.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "revoked", reason: reason.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json?.error?.message ?? "Unable to revoke exception.");
        return;
      }
      setReason("");
      reload();
    } catch {
      setActionError("Network error while revoking exception.");
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/exceptions"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-950 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Exceptions
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-950">
            {ex.exception_code}
          </h1>
          <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-800">
            {ex.status}
          </span>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Exception Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <span className="font-medium text-slate-600">Approved By: </span>
            <span>{ex.approved_by}</span>
          </div>
          <div>
            <span className="font-medium text-slate-600">Approval Authority: </span>
            <span>{ex.approval_authority}</span>
          </div>
          <div>
            <span className="font-medium text-slate-600">Scope / Transaction: </span>
            <span className="font-mono text-xs">{ex.transaction_reference ?? "—"}</span>
          </div>
          <div>
            <span className="font-medium text-slate-600">Related Case: </span>
            {data.related_case ? (
              <Link
                href={`/cases/${data.related_case.id}`}
                className="font-mono text-xs text-blue-950 hover:underline"
              >
                {data.related_case.case_reference}
              </Link>
            ) : (
              <span>Not linked to a specific case</span>
            )}
          </div>
          <div>
            <span className="font-medium text-slate-600">Effective From: </span>
            <span>{formatDateTime(ex.effective_from)}</span>
          </div>
          <div>
            <span className="font-medium text-slate-600">Effective Until: </span>
            <span>{formatDateTime(ex.effective_until)}</span>
          </div>
        </CardContent>
      </Card>

      {canManage && ex.status !== "revoked" ? (
        <Card className="border-red-200">
          <CardHeader>
            <CardTitle>Revoke Exception</CardTitle>
            <CardDescription>
              Revoking an exception preserves the record for audit history and blocks future use.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {actionError ? (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {actionError}
              </div>
            ) : null}
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for revoking (required, min 3 characters)..."
            />
            <Button
              variant="outline"
              disabled={updating || reason.trim().length < 3}
              onClick={handleRevoke}
              className="border-red-300 text-red-700 hover:bg-red-50"
            >
              {updating ? "Revoking..." : "Revoke Exception"}
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
