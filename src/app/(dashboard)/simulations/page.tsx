"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DecisionBadge } from "@/components/shared/status-badge";
import type { DecisionOutcome } from "@/types";

interface SimulationResult {
  is_hypothetical: true;
  original_decision: DecisionOutcome;
  original_reason_code: string;
  simulated_decision: DecisionOutcome;
  simulated_reason_code: string;
  changed_fields: string[];
  explanation: string;
}

export default function SimulationsPage() {
  const [caseId, setCaseId] = useState("CASE-DEMO-101");
  const [verifiedException, setVerifiedException] = useState(true);
  const [registerAvailable, setRegisterAvailable] = useState(true);
  const [daysOverride, setDaysOverride] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);

  async function handleRun(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSimResult(null);
    try {
      const changes: Array<{ field: string; value: boolean | number }> = [
        { field: "verified_exception", value: verifiedException },
        { field: "register_available", value: registerAvailable },
      ];
      if (daysOverride.trim() !== "" && !Number.isNaN(Number(daysOverride))) {
        changes.push({ field: "days_since_purchase", value: Number(daysOverride) });
      }

      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          case_id: caseId.trim(),
          changes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Simulation failed.");
        return;
      }
      setSimResult(json);
    } catch {
      setError("Network error while running simulation.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">Simulation Lab</h1>
        <p className="text-sm text-slate-600">
          Hypothetical what-if counterfactual testing on isolated snapshots — never modifies real cases (use Test Lab for saved regression benchmarks).
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Counterfactual Scenario</CardTitle>
          <CardDescription>
            Hypothetical outcomes never modify stored decisions or trigger real transactions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRun} className="space-y-4">
            {error ? (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {error}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="sim_case_id" className="text-sm font-medium text-slate-700">
                Case ID or Reference
              </label>
              <Input
                id="sim_case_id"
                required
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                id="verified_exception"
                type="checkbox"
                checked={verifiedException}
                onChange={(e) => setVerifiedException(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <label htmlFor="verified_exception" className="text-sm text-slate-700">
                Assume a valid verified exception exists
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="register_available"
                type="checkbox"
                checked={registerAvailable}
                onChange={(e) => setRegisterAvailable(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <label htmlFor="register_available" className="text-sm text-slate-700">
                Exception register is available
              </label>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="days_override" className="text-sm font-medium text-slate-700">
                Optional: Override Days Since Purchase
              </label>
              <Input
                id="days_override"
                type="number"
                min={0}
                value={daysOverride}
                onChange={(e) => setDaysOverride(e.target.value)}
                placeholder="Leave blank to keep original record"
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="bg-blue-950 text-white hover:bg-blue-900"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Running Simulation...
                </>
              ) : (
                "Run Hypothetical Simulation"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {simResult ? (
        <Card className="border-blue-200">
          <CardHeader>
            <CardTitle>Hypothetical Comparison (Isolated)</CardTitle>
            <CardDescription>{simResult.explanation}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-md border border-slate-200 p-4">
              <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Original</p>
              <DecisionBadge outcome={simResult.original_decision} />
              <p className="mt-2 font-mono text-xs text-slate-600">
                {simResult.original_reason_code}
              </p>
            </div>
            <div className="rounded-md border border-blue-200 bg-blue-50/40 p-4">
              <p className="mb-2 text-xs font-semibold uppercase text-blue-700">
                Simulated (Hypothetical)
              </p>
              <DecisionBadge outcome={simResult.simulated_decision} />
              <p className="mt-2 font-mono text-xs text-slate-600">
                {simResult.simulated_reason_code}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
