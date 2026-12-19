"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { DemoBadge, isDemoReference } from "@/components/shared/demo-badge";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { formatDateTime } from "@/lib/utils/dates";
import type { CaseRecord, UserRole } from "@/types";

const PAGE_SIZE = 15;

export default function CasesPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);

  const filterParams = useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (statusFilter) params.set("status", statusFilter);
    return params;
  }, [search, statusFilter]);

  const url = useMemo(() => {
    const params = new URLSearchParams(filterParams);
    params.set("limit", String(PAGE_SIZE));
    params.set("offset", String(page * PAGE_SIZE));
    return `/api/cases?${params.toString()}`;
  }, [filterParams, page]);

  const exportUrl = `/api/cases/export?${filterParams.toString()}`;

  const { data, loading, error, reload: loadCases } = useFetchData<{
    cases: CaseRecord[];
    total: number;
  }>(url);
  const { data: meData } = useFetchData<{ user?: { role: UserRole } }>("/api/auth/me");
  const isAdmin = meData?.user?.role === "admin";

  const cases = data?.cases ?? [];
  const total = data?.total ?? cases.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Cases</h1>
          <p className="text-sm text-slate-600">
            Browse and inspect submitted customer cases ({total} total).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin ? (
            <a href={exportUrl}>
              <Button variant="outline" size="sm">
                <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                Export CSV
              </Button>
            </a>
          ) : null}
          <Link href="/evaluate">
            <Button className="bg-blue-950 text-white hover:bg-blue-900">New Evaluation</Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filter Cases</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <Input
              className="pl-9"
              placeholder="Search by Case ID or Customer Reference..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <select
            className="min-h-11 md:min-h-0 md:h-9 w-full sm:w-auto rounded-md border border-slate-200 bg-white px-3 text-base md:text-sm text-slate-700"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            aria-label="Filter by case status"
          >
            <option value="">All Statuses</option>
            <option value="new">New</option>
            <option value="processing">Processing</option>
            <option value="completed">Completed</option>
            <option value="needs_review">Needs Review</option>
            <option value="archived">Archived</option>
          </select>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Loading cases..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadCases} />
      ) : cases.length === 0 ? (
        search.trim() !== "" || statusFilter !== "" ? (
          <EmptyState
            title="No cases match this filter"
            description="Try clearing or adjusting your search query or status filter."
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
            title="No cases submitted yet"
            description="Cases are created when a customer request is submitted via New Evaluation or the Customer Portal."
            action={
              <Link href="/evaluate">
                <Button size="sm">New Evaluation</Button>
              </Link>
            }
          />
        )
      ) : (
        <Card>
          <CardContent className="pt-5 space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Case ID</TableHead>
                  <TableHead>Customer Ref</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cases.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/cases/${c.id}`}
                          className="text-blue-950 hover:underline"
                        >
                          {c.case_reference}
                        </Link>
                        {isDemoReference(c.case_reference) ? <DemoBadge /> : null}
                      </div>
                    </TableCell>
                    <TableCell>{c.customer_reference}</TableCell>
                    <TableCell className="capitalize">{c.category}</TableCell>
                    <TableCell className="capitalize">{c.status.replace("_", " ")}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-slate-600">
                      {formatDateTime(c.created_at)}
                    </TableCell>
                    <TableCell>
                      <Link href={`/cases/${c.id}`}>
                        <Button variant="outline" size="sm">
                          Open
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
