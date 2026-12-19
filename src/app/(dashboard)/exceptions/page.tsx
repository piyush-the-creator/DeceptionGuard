"use client";

import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import type { ExceptionRecord } from "@/types";

export default function ExceptionsPage() {
  const { data, loading, error, reload: load } = useFetchData<{ exceptions: ExceptionRecord[] }>(
    "/api/exceptions",
  );
  const exceptions = data?.exceptions ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">Exceptions</h1>
        <p className="text-sm text-slate-500">
          Registered exception approvals verified against authorized approvers and validity windows.
        </p>
      </div>

      {loading ? (
        <LoadingState label="Loading exception register..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : exceptions.length === 0 ? (
        <EmptyState
          title="No registered exceptions"
          description="Customer claims of manager approval do not appear here unless formally registered."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Exception Register</CardTitle>
            <CardDescription>
              Only verified, non-expired, non-revoked exceptions override standard policy rules.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Exception Code</TableHead>
                  <TableHead>Approved By</TableHead>
                  <TableHead>Authority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Valid Until</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {exceptions.map((ex) => (
                  <TableRow key={ex.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {ex.exception_code}
                    </TableCell>
                    <TableCell>{ex.approved_by}</TableCell>
                    <TableCell>{ex.approval_authority}</TableCell>
                    <TableCell className="capitalize font-medium">{ex.status}</TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {new Date(ex.effective_until).toLocaleDateString()}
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
