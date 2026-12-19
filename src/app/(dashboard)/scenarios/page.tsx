"use client";

import { useState } from "react";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { DecisionBadge } from "@/components/shared/status-badge";
import type { DecisionOutcome } from "@/types";

interface Scenario {
  id: string;
  name: string;
  description: string;
  category: string;
  expected_outcome: DecisionOutcome;
}

export default function ScenariosPage() {
  const { data, loading, error, reload: load } = useFetchData<{ scenarios: Scenario[] }>(
    "/api/scenarios",
  );
  const scenarios = data?.scenarios ?? [];
  const [running, setRunning] = useState(false);

  async function runAll() {
    setRunning(true);
    try {
      await fetch("/api/scenarios/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Test Lab</h1>
          <p className="text-sm text-slate-500">
            Paired scenario benchmarks and adversarial decision reliability tests.
          </p>
        </div>
        <Button
          onClick={runAll}
          disabled={running || scenarios.length === 0}
          className="bg-blue-950 text-white hover:bg-blue-900"
        >
          {running ? "Running..." : "Run Stored Scenarios"}
        </Button>
      </div>

      {loading ? (
        <LoadingState label="Loading test scenarios..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : scenarios.length === 0 ? (
        <EmptyState
          title="No stored scenarios yet"
          description="Add scenarios via /api/scenarios or run the paired Vitest suite in tests/."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Benchmark Scenarios</CardTitle>
            <CardDescription>Evaluated deterministically against expected outcomes.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Scenario</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Expected Outcome</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {scenarios.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell className="capitalize">{s.category}</TableCell>
                    <TableCell>
                      <DecisionBadge outcome={s.expected_outcome} />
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
