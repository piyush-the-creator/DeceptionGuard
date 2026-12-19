"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { formatDate } from "@/lib/utils/dates";
import type { PolicyDefinition, UserRole } from "@/types";

const PAGE_SIZE = 15;

export default function PoliciesPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);
  const [showCreate, setShowCreate] = useState(false);

  const [policyCode, setPolicyCode] = useState("");
  const [name, setName] = useState("");
  const [version, setVersion] = useState("2");
  const [description, setDescription] = useState("");
  const [windowDays, setWindowDays] = useState("14");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const url = useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (statusFilter) params.set("status", statusFilter);
    params.set("limit", String(PAGE_SIZE));
    params.set("offset", String(page * PAGE_SIZE));
    return `/api/policies?${params.toString()}`;
  }, [search, statusFilter, page]);

  const { data, loading, error, reload } = useFetchData<{
    policies: PolicyDefinition[];
    total: number;
  }>(url);
  const { data: meData } = useFetchData<{ user?: { role: UserRole } }>("/api/auth/me");
  const isAdmin = meData?.user?.role === "admin";

  const policies = data?.policies ?? [];
  const total = data?.total ?? policies.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/policies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          policy_code: policyCode.trim(),
          name: name.trim(),
          version: Number(version) || 1,
          description: description.trim() || undefined,
          effective_from: new Date().toISOString(),
          rules_json: [
            {
              rule_id: "R-001",
              field: "days_since_purchase",
              operator: "less_than_or_equal",
              value: Number(windowDays) || 14,
              result: "eligible",
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCreateError(json?.error?.message ?? "Unable to create policy draft.");
        return;
      }
      setPolicyCode("");
      setName("");
      setDescription("");
      setShowCreate(false);
      reload();
    } catch {
      setCreateError("Network error while creating policy.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Policies</h1>
          <p className="text-sm text-slate-600">
            Versioned company policies used by the deterministic policy engine ({total} total).
          </p>
        </div>
        {isAdmin ? (
          <Button
            onClick={() => setShowCreate((s) => !s)}
            className="bg-blue-950 text-white hover:bg-blue-900"
          >
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            {showCreate ? "Cancel" : "Create Draft Policy"}
          </Button>
        ) : null}
      </div>

      {isAdmin && showCreate ? (
        <Card>
          <CardHeader>
            <CardTitle>Create Draft Policy Version</CardTitle>
            <CardDescription>
              New policies start as Drafts. Activate from the policy detail view to supersede older versions.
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
                  <label htmlFor="pol_code" className="text-sm font-medium text-slate-700">
                    Policy Code
                  </label>
                  <Input
                    id="pol_code"
                    required
                    value={policyCode}
                    onChange={(e) => setPolicyCode(e.target.value)}
                    placeholder="e.g., REFUND-001"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="pol_name" className="text-sm font-medium text-slate-700">
                    Policy Name
                  </label>
                  <Input
                    id="pol_name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Extended Refund Policy"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="pol_ver" className="text-sm font-medium text-slate-700">
                    Version Number
                  </label>
                  <Input
                    id="pol_ver"
                    type="number"
                    min={1}
                    required
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="pol_days" className="text-sm font-medium text-slate-700">
                    Max Days Since Purchase (Rule R-001)
                  </label>
                  <Input
                    id="pol_days"
                    type="number"
                    min={1}
                    required
                    value={windowDays}
                    onChange={(e) => setWindowDays(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="pol_desc" className="text-sm font-medium text-slate-700">
                  Description
                </label>
                <Input
                  id="pol_desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Summary of policy applicability..."
                />
              </div>
              <Button
                type="submit"
                disabled={creating}
                className="bg-blue-950 text-white hover:bg-blue-900"
              >
                {creating ? "Saving..." : "Save Draft Policy"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Filter Policies</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Input
            className="flex-1 min-w-[220px]"
            placeholder="Search by Policy Code or Name..."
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
            aria-label="Filter by policy status"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="superseded">Superseded</option>
            <option value="expired">Expired</option>
            <option value="archived">Archived</option>
          </select>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Loading policies..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : policies.length === 0 ? (
        <EmptyState
          title="No policies found"
          description="Policies define deterministic eligibility rules. Active policies govern new evaluations."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Policy Versions</CardTitle>
            <CardDescription>
              Historical and superseded policy versions are preserved for audit reproducibility.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Policy Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Effective From</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {policies.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      <Link href={`/policies/${p.id}`} className="text-blue-950 hover:underline">
                        {p.policy_code}
                      </Link>
                    </TableCell>
                    <TableCell>{p.name}</TableCell>
                    <TableCell>v{p.version}</TableCell>
                    <TableCell className="capitalize font-medium">{p.status}</TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {formatDate(p.effective_from)}
                    </TableCell>
                    <TableCell>
                      <Link href={`/policies/${p.id}`}>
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
