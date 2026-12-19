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

interface ScenarioRunResult {
  scenario_id: string;
  actual_outcome: DecisionOutcome;
  expected_outcome: DecisionOutcome;
  passed: boolean;
}

export default function ScenariosPage() {
  const { data, loading, error, reload: load } = useFetchData<{ scenarios: Scenario[] }>(
    "/api/scenarios",
  );
  const scenarios = data?.scenarios ?? [];
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [runs, setRuns] = useState<ScenarioRunResult[]>([]);

  async function runAll() {
    setRunning(true);
    setRunError(null);
    try {
      const res = await fetch("/api/scenarios/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        setRunError(json?.error?.message ?? "Unable to execute scenarios.");
        return;
      }
      setRuns(json.runs ?? []);
    } catch {
      setRunError("Network error while running scenarios.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Test Lab</h1>
          <p className="text-sm text-slate-600">
            Saved regression benchmarks that compare deterministic outcomes against expected results (use Simulation Lab for ad-hoc what-if testing).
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

      {runError ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {runError}
        </div>
      ) : null}

      {loading ? (
        <LoadingState label="Loading test scenarios..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : scenarios.length === 0 ? (
        <EmptyState
          title="No test scenarios available"
          description="Test scenarios are managed by an administrator to benchmark policy and decision accuracy."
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
                  {runs.length > 0 ? <TableHead>Latest Result</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {scenarios.map((s) => {
                  const run = runs.find((r) => r.scenario_id === s.id);
                  return (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell className="capitalize">{s.category}</TableCell>
                      <TableCell>
                        <DecisionBadge outcome={s.expected_outcome} />
                      </TableCell>
                      {runs.length > 0 ? (
                        <TableCell>
                          {run ? (
                            <span
                              className={
                                run.passed
                                  ? "rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-800"
                                  : "rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-800"
                              }
                            >
                              {run.passed ? "Pass" : `Fail (${run.actual_outcome})`}
                            </span>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
