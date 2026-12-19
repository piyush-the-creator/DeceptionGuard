"use client";

import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import type { PolicyDefinition } from "@/types";

export default function PoliciesPage() {
  const { data, loading, error, reload: load } = useFetchData<{ policies: PolicyDefinition[] }>(
    "/api/policies",
  );
  const policies = data?.policies ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">Policies</h1>
        <p className="text-sm text-slate-500">
          Versioned company policies used by the deterministic policy engine.
        </p>
      </div>

      {loading ? (
        <LoadingState label="Loading policies..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : policies.length === 0 ? (
        <EmptyState
          title="No policies configured"
          description="Seed or create an active policy version to evaluate customer requests."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Policy Versions</CardTitle>
            <CardDescription>
              Historical and superseded policy versions are preserved for audit reproducibility.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Policy Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Effective From</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {policies.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {p.policy_code}
                    </TableCell>
                    <TableCell>{p.name}</TableCell>
                    <TableCell>v{p.version}</TableCell>
                    <TableCell className="capitalize font-medium">{p.status}</TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {new Date(p.effective_from).toLocaleDateString()}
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
