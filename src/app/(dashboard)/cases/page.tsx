"use client";

import { useMemo, useState } from "react";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import type { CaseRecord } from "@/types";

export default function CasesPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const url = useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (statusFilter) params.set("status", statusFilter);
    return `/api/cases?${params.toString()}`;
  }, [search, statusFilter]);

  const { data, loading, error, reload: loadCases } = useFetchData<{ cases: CaseRecord[] }>(url);
  const cases = data?.cases ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Cases</h1>
          <p className="text-sm text-slate-500">Browse and inspect submitted customer cases.</p>
        </div>
        <Link href="/evaluate">
          <Button className="bg-blue-950 text-white hover:bg-blue-900">New Case</Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filter Cases</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search by Case ID or Customer Reference..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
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
        <EmptyState
          title="No matching cases"
          description="Create and evaluate a new case to see it listed here."
          action={
            <Link href="/evaluate">
              <Button size="sm">New Evaluation</Button>
            </Link>
          }
        />
      ) : (
        <Card>
          <CardContent className="pt-5">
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
                    <TableCell className="font-medium">{c.case_reference}</TableCell>
                    <TableCell>{c.customer_reference}</TableCell>
                    <TableCell className="capitalize">{c.category}</TableCell>
                    <TableCell className="capitalize">{c.status.replace("_", " ")}</TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {new Date(c.created_at).toLocaleString()}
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
          </CardContent>
        </Card>
      )}
    </div>
  );
}
