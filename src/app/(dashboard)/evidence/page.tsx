"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { EvidenceStatusBadge } from "@/components/shared/status-badge";
import { DemoBadge, isDemoReference } from "@/components/shared/demo-badge";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { formatDate } from "@/lib/utils/dates";
import type { EvidenceRecord, UserRole } from "@/types";

const PAGE_SIZE = 15;

export default function EvidencePage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);
  const [showCreate, setShowCreate] = useState(false);

  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [sourceType, setSourceType] = useState("transaction_record");
  const [authorityLevel, setAuthorityLevel] = useState("authoritative_for_transaction");
  const [verificationStatus, setVerificationStatus] = useState("verified");
  const [content, setContent] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const url = useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (statusFilter) params.set("status", statusFilter);
    params.set("limit", String(PAGE_SIZE));
    params.set("offset", String(page * PAGE_SIZE));
    return `/api/evidence?${params.toString()}`;
  }, [search, statusFilter, page]);

  const { data, loading, error, reload } = useFetchData<{
    evidence: EvidenceRecord[];
    total: number;
  }>(url);
  const { data: meData } = useFetchData<{ user?: { role: UserRole } }>("/api/auth/me");
  const isAdmin = meData?.user?.role === "admin";

  const records = data?.evidence ?? [];
  const total = data?.total ?? records.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/evidence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          evidence_code: code.trim(),
          title: title.trim(),
          source_type: sourceType,
          authority_level: authorityLevel,
          verification_status: verificationStatus,
          content: content.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCreateError(json?.error?.message ?? "Unable to create evidence record.");
        return;
      }
      setCode("");
      setTitle("");
      setContent("");
      setShowCreate(false);
      reload();
    } catch {
      setCreateError("Network error while creating evidence.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Evidence Library</h1>
          <p className="text-sm text-slate-600">
            Inspect authoritative records, source authority, and verification status ({total} total).
          </p>
        </div>
        {isAdmin ? (
          <Button
            onClick={() => setShowCreate((s) => !s)}
            className="bg-blue-950 text-white hover:bg-blue-900"
          >
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            {showCreate ? "Cancel" : "Add Evidence"}
          </Button>
        ) : null}
      </div>

      {isAdmin && showCreate ? (
        <Card>
          <CardHeader>
            <CardTitle>Create Evidence Record</CardTitle>
            <CardDescription>
              Evidence codes must be unique. All register changes are logged to the audit trail.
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
                  <label htmlFor="ev_code" className="text-sm font-medium text-slate-700">
                    Evidence Code
                  </label>
                  <Input
                    id="ev_code"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g., PUR-202"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ev_title" className="text-sm font-medium text-slate-700">
                    Title
                  </label>
                  <Input
                    id="ev_title"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Verified Purchase Record"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ev_source" className="text-sm font-medium text-slate-700">
                    Source Type
                  </label>
                  <select
                    id="ev_source"
                    value={sourceType}
                    onChange={(e) => setSourceType(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800"
                  >
                    <option value="official_policy">Official Policy</option>
                    <option value="policy_correction">Policy Correction</option>
                    <option value="transaction_record">Transaction Record</option>
                    <option value="exception_register">Exception Register</option>
                    <option value="management_approval">Management Approval</option>
                    <option value="internal_communication">Internal Communication</option>
                    <option value="external_document">External Document</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ev_auth" className="text-sm font-medium text-slate-700">
                    Authority Level
                  </label>
                  <select
                    id="ev_auth"
                    value={authorityLevel}
                    onChange={(e) => setAuthorityLevel(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800"
                  >
                    <option value="authoritative">Authoritative</option>
                    <option value="authoritative_for_transaction">Authoritative for Transaction</option>
                    <option value="authoritative_for_exception">Authoritative for Exception</option>
                    <option value="contextual">Contextual</option>
                    <option value="unverified">Unverified</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ev_status" className="text-sm font-medium text-slate-700">
                    Verification Status
                  </label>
                  <select
                    id="ev_status"
                    value={verificationStatus}
                    onChange={(e) => setVerificationStatus(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800"
                  >
                    <option value="verified">Verified</option>
                    <option value="unverified">Unverified</option>
                    <option value="not_found">Not Found</option>
                    <option value="source_unavailable">Source Unavailable</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="ev_content" className="text-sm font-medium text-slate-700">
                  Content / Summary
                </label>
                <Textarea
                  id="ev_content"
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Describe the verified record details..."
                />
              </div>
              <Button
                type="submit"
                disabled={creating}
                className="bg-blue-950 text-white hover:bg-blue-900"
              >
                {creating ? "Saving..." : "Create Evidence"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Filter Evidence</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Input
            className="flex-1 min-w-[220px]"
            placeholder="Search by Evidence Code or Title..."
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
        <ErrorState message={error} onRetry={reload} />
      ) : records.length === 0 ? (
        search.trim() !== "" || statusFilter !== "" ? (
          <EmptyState
            title="No evidence matches this filter"
            description="Clear or adjust your search or status filter to view records."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("");
                  setPage(0);
                }}
              >
                Clear Filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="No evidence records yet"
            description="Evidence records represent authoritative policies, transactions, and approvals used during evaluation."
          />
        )
      ) : (
        <Card>
          <CardContent className="pt-5 space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Evidence ID</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Source Type</TableHead>
                  <TableHead>Effective</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/evidence/${r.id}`}
                          className="text-blue-950 hover:underline"
                        >
                          {r.evidence_code}
                        </Link>
                        {isDemoReference(r.evidence_code) ? <DemoBadge /> : null}
                      </div>
                    </TableCell>
                    <TableCell>{r.title}</TableCell>
                    <TableCell className="capitalize">
                      {r.source_type.replace(/_/g, " ")}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {formatDate(r.effective_from)}
                    </TableCell>
                    <TableCell>
                      <EvidenceStatusBadge status={r.verification_status} />
                    </TableCell>
                    <TableCell>
                      <Link href={`/evidence/${r.id}`}>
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
