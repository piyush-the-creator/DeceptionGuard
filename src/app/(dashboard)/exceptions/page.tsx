"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { DemoBadge, isDemoReference } from "@/components/shared/demo-badge";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { formatDate } from "@/lib/utils/dates";
import type { ExceptionRecord, UserRole } from "@/types";

const PAGE_SIZE = 15;

export default function ExceptionsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);
  const [showCreate, setShowCreate] = useState(false);

  const [code, setCode] = useState("");
  const [txRef, setTxRef] = useState("");
  const [approvedBy, setApprovedBy] = useState("");
  const [authority, setAuthority] = useState("regional_manager");
  const [validDays, setValidDays] = useState("30");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const url = useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (statusFilter) params.set("status", statusFilter);
    params.set("limit", String(PAGE_SIZE));
    params.set("offset", String(page * PAGE_SIZE));
    return `/api/exceptions?${params.toString()}`;
  }, [search, statusFilter, page]);

  const { data, loading, error, reload } = useFetchData<{
    exceptions: ExceptionRecord[];
    total: number;
  }>(url);
  const { data: meData } = useFetchData<{ user?: { role: UserRole } }>("/api/auth/me");
  const canManage =
    meData?.user?.role === "admin" || meData?.user?.role === "reviewer";

  const exceptions = data?.exceptions ?? [];
  const total = data?.total ?? exceptions.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const now = new Date();
      const until = new Date(now.getTime() + (Number(validDays) || 30) * 86_400_000);
      const res = await fetch("/api/exceptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exception_code: code.trim(),
          transaction_reference: txRef.trim() || null,
          approved_by: approvedBy.trim(),
          approval_authority: authority,
          status: "approved",
          effective_from: now.toISOString(),
          effective_until: until.toISOString(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCreateError(json?.error?.message ?? "Unable to create exception.");
        return;
      }
      setCode("");
      setTxRef("");
      setApprovedBy("");
      setShowCreate(false);
      reload();
    } catch {
      setCreateError("Network error while creating exception.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Exceptions</h1>
          <p className="text-sm text-slate-600">
            Registered exception approvals verified against authorized approvers and validity windows ({total} total).
          </p>
        </div>
        {canManage ? (
          <Button
            onClick={() => setShowCreate((s) => !s)}
            className="bg-blue-950 text-white hover:bg-blue-900"
          >
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            {showCreate ? "Cancel" : "Register Exception"}
          </Button>
        ) : null}
      </div>

      {canManage && showCreate ? (
        <Card>
          <CardHeader>
            <CardTitle>Register Authorized Exception</CardTitle>
            <CardDescription>
              Requires unique exception code, scope (transaction reference), approver, and validity window.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              {createError ? (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {createError}
                </div>
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="ex_code" className="text-sm font-medium text-slate-700">
                    Exception Code
                  </label>
                  <Input
                    id="ex_code"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g., EXC-301"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ex_tx" className="text-sm font-medium text-slate-700">
                    Transaction / Scope Reference
                  </label>
                  <Input
                    id="ex_tx"
                    required
                    value={txRef}
                    onChange={(e) => setTxRef(e.target.value)}
                    placeholder="e.g., TXN-101"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ex_by" className="text-sm font-medium text-slate-700">
                    Approved By
                  </label>
                  <Input
                    id="ex_by"
                    required
                    value={approvedBy}
                    onChange={(e) => setApprovedBy(e.target.value)}
                    placeholder="Jane Doe"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ex_auth" className="text-sm font-medium text-slate-700">
                    Approval Authority
                  </label>
                  <select
                    id="ex_auth"
                    value={authority}
                    onChange={(e) => setAuthority(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800"
                  >
                    <option value="regional_manager">Regional Manager</option>
                    <option value="support_director">Support Director</option>
                    <option value="vp_operations">VP Operations</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ex_days" className="text-sm font-medium text-slate-700">
                    Validity Window (days from now)
                  </label>
                  <Input
                    id="ex_days"
                    type="number"
                    min={1}
                    required
                    value={validDays}
                    onChange={(e) => setValidDays(e.target.value)}
                  />
                </div>
              </div>
              <Button
                type="submit"
                disabled={creating}
                className="bg-blue-950 text-white hover:bg-blue-900"
              >
                {creating ? "Saving..." : "Register Exception"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Filter Exceptions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Input
            className="flex-1 min-w-[220px]"
            placeholder="Search by Exception Code, Approver, or Scope..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
          <select
            className="min-h-11 md:min-h-0 md:h-9 w-full sm:w-auto rounded-md border border-slate-200 bg-white px-3 text-base md:text-sm text-slate-700"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            aria-label="Filter by exception status"
          >
            <option value="">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="expired">Expired</option>
            <option value="revoked">Revoked</option>
            <option value="pending">Pending</option>
            <option value="unverified">Unverified</option>
          </select>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Loading exception register..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : exceptions.length === 0 ? (
        <EmptyState
          title="No exceptions found"
          description="Customer claims of manager approval do not appear here unless formally registered."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Exception Register</CardTitle>
            <CardDescription>
              Expired exceptions are automatically marked expired based on validity date.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Exception Code</TableHead>
                  <TableHead>Scope</TableHead>
                  <TableHead>Approved By</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Valid Until</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {exceptions.map((ex) => (
                  <TableRow key={ex.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/exceptions/${ex.id}`}
                          className="text-blue-950 hover:underline"
                        >
                          {ex.exception_code}
                        </Link>
                        {isDemoReference(ex.exception_code) ? <DemoBadge /> : null}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {ex.transaction_reference ?? "Case-scoped"}
                    </TableCell>
                    <TableCell>{ex.approved_by}</TableCell>
                    <TableCell className="capitalize font-medium">{ex.status}</TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {formatDate(ex.effective_until)}
                    </TableCell>
                    <TableCell>
                      <Link href={`/exceptions/${ex.id}`}>
                        <Button variant="outline" size="sm">
                          Inspect
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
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
