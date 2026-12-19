"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { DecisionBadge, EvidenceStatusBadge } from "@/components/shared/status-badge";
import { DemoBadge, isDemoReference } from "@/components/shared/demo-badge";
import { ClaimVsFactTable } from "@/components/decisions/claim-vs-fact-table";
import { TrustLedger } from "@/components/decisions/trust-ledger";
import { useFetchData } from "@/lib/hooks/use-fetch-data";
import { formatDateTime } from "@/lib/utils/dates";
import type {
  ClaimVerificationResult,
  EvaluatedEvidenceItem,
} from "@/modules/evidence/evidence-verifier";
import type { DecisionResult, EvidenceRecord, PolicyDefinition } from "@/types";

interface EvaluateApiResponse extends DecisionResult {
  decision_id?: string;
  verification?: {
    claim_results: ClaimVerificationResult[];
    verified_facts: Record<string, unknown>;
    evaluated_evidence: EvaluatedEvidenceItem[];
  };
}

function deriveCategoryFromPolicyCode(policyCode: string): string {
  const prefix = policyCode.split("-")[0]?.trim().toLowerCase();
  return prefix || "refund";
}

export default function EvaluatePage() {
  const { data: policiesData, loading: loadingPolicies } = useFetchData<{
    policies: PolicyDefinition[];
  }>("/api/policies");
  const { data: evidenceData, loading: loadingEvidence } = useFetchData<{
    evidence: EvidenceRecord[];
  }>("/api/evidence?limit=200");

  const activeCategories = useMemo(() => {
    const active = (policiesData?.policies ?? []).filter((p) => p.status === "active");
    const unique = new Set(active.map((p) => deriveCategoryFromPolicyCode(p.policy_code)));
    return Array.from(unique);
  }, [policiesData]);

  const allEvidence = useMemo(() => evidenceData?.evidence ?? [], [evidenceData]);

  const [customerRef, setCustomerRef] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [customerMessage, setCustomerMessage] = useState("");
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [evidenceSearch, setEvidenceSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EvaluateApiResponse | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (result && resultRef.current) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      resultRef.current.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "start",
      });
    }
  }, [result]);

  const effectiveCategory = selectedCategory || activeCategories[0] || "";

  const filteredEvidence = useMemo(() => {
    const q = evidenceSearch.trim().toLowerCase();
    if (!q) return allEvidence;
    return allEvidence.filter(
      (ev) =>
        ev.evidence_code.toLowerCase().includes(q) ||
        ev.title.toLowerCase().includes(q) ||
        ev.source_type.toLowerCase().includes(q),
    );
  }, [allEvidence, evidenceSearch]);

  function toggleEvidence(ev: EvidenceRecord) {
    if (ev.verification_status === "superseded") return;
    setSelectedCodes((prev) =>
      prev.includes(ev.evidence_code)
        ? prev.filter((c) => c !== ev.evidence_code)
        : [...prev, ev.evidence_code],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!effectiveCategory) {
      setError("No active policy category is available. An administrator must activate a policy first.");
      return;
    }

    if (selectedCodes.length === 0) {
      setError("Please select at least one evidence record from the Evidence Picker.");
      return;
    }

    const validSet = new Set(
      allEvidence
        .filter((ev) => ev.verification_status !== "superseded")
        .map((ev) => ev.evidence_code),
    );
    const invalidSelected = selectedCodes.filter((c) => !validSet.has(c));
    if (invalidSelected.length > 0) {
      setError(`Invalid or superseded evidence selected: ${invalidSelected.join(", ")}`);
      return;
    }

    setSubmitting(true);

    try {
      const caseRes = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_reference: customerRef.trim(),
          category: effectiveCategory,
          customer_message: customerMessage.trim(),
        }),
      });
      const caseJson = await caseRes.json();
      if (!caseRes.ok) {
        setError(caseJson?.error?.message ?? "Failed to create case.");
        return;
      }

      const evalRes = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          case_id: caseJson.case.case_reference,
          customer_message: customerMessage.trim(),
          evidence_ids: selectedCodes,
        }),
      });
      const evalJson = await evalRes.json();
      if (!evalRes.ok) {
        setError(evalJson?.error?.message ?? "Evaluation failed.");
        return;
      }

      setResult(evalJson);
    } catch {
      setError("Network error during case evaluation.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">New Evaluation</h1>
        <p className="text-sm text-slate-600">
          Submit a customer claim for AI extraction, evidence verification, and deterministic decisioning.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Customer Request</CardTitle>
          <CardDescription>
            Customer statements are treated as untrusted claims until verified against authoritative records.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {error ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
              >
                {error}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="customer_ref" className="text-sm font-medium text-slate-700">
                  Customer Reference
                </label>
                <Input
                  id="customer_ref"
                  required
                  value={customerRef}
                  onChange={(e) => setCustomerRef(e.target.value)}
                  placeholder="e.g., CUST-101"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="category" className="text-sm font-medium text-slate-700">
                  Request Category
                </label>
                <select
                  id="category"
                  required
                  disabled={loadingPolicies || activeCategories.length === 0}
                  value={effectiveCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="min-h-11 md:min-h-0 md:h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-base md:text-sm capitalize text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-950 disabled:opacity-50"
                >
                  {activeCategories.length === 0 ? (
                    <option value="">No active policy categories</option>
                  ) : (
                    activeCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))
                  )}
                </select>
                <p className="text-xs text-slate-600">
                  Populated from active policies (categories without an active policy cannot be evaluated).
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="customer_message" className="text-sm font-medium text-slate-700">
                Customer Statement
              </label>
              <Textarea
                id="customer_message"
                required
                value={customerMessage}
                onChange={(e) => setCustomerMessage(e.target.value)}
                placeholder="Enter the customer's claim or request (e.g., My manager approved a 21-day refund)."
              />
            </div>

            {/* Searchable Multi-Select Evidence Picker */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="evidence_search" className="text-sm font-medium text-slate-700">
                  Evidence Records ({selectedCodes.length} selected)
                </label>
                {selectedCodes.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSelectedCodes([])}
                    className="text-xs font-medium text-blue-950 hover:underline"
                  >
                    Clear selection
                  </button>
                ) : null}
              </div>

              {selectedCodes.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {selectedCodes.map((code) => (
                    <span
                      key={code}
                      className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-xs font-medium text-blue-950"
                    >
                      {code}
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedCodes((prev) => prev.filter((c) => c !== code))
                        }
                        aria-label={`Remove ${code}`}
                        className="rounded-full p-0.5 hover:bg-blue-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  Select at least one policy record and relevant transaction or exception records below.
                </p>
              )}

              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <Input
                  id="evidence_search"
                  className="pl-9"
                  placeholder="Search evidence by code, title, or source type..."
                  value={evidenceSearch}
                  onChange={(e) => setEvidenceSearch(e.target.value)}
                />
              </div>

              <div className="max-h-60 overflow-y-auto rounded-md border border-slate-200 divide-y divide-slate-100">
                {loadingEvidence ? (
                  <div className="p-4 text-center text-xs text-slate-600">
                    Loading evidence records...
                  </div>
                ) : filteredEvidence.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-600">
                    No evidence records match your search.
                  </div>
                ) : (
                  filteredEvidence.map((ev) => {
                    const isSuperseded = ev.verification_status === "superseded";
                    const isSelected = selectedCodes.includes(ev.evidence_code);
                    return (
                      <label
                        key={ev.id}
                        className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-xs ${
                          isSuperseded
                            ? "cursor-not-allowed bg-slate-50 opacity-70"
                            : isSelected
                              ? "bg-blue-50/50"
                              : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            disabled={isSuperseded}
                            checked={isSelected}
                            onChange={() => toggleEvidence(ev)}
                            className="h-4 w-4 rounded border-slate-300"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-semibold text-slate-900">
                                {ev.evidence_code}
                              </span>
                              {isDemoReference(ev.evidence_code) ? <DemoBadge /> : null}
                              <span className="capitalize text-slate-600">
                                ({ev.source_type.replace(/_/g, " ")})
                              </span>
                            </div>
                            <p className="truncate text-slate-600">{ev.title}</p>
                            {isSuperseded ? (
                              <p className="text-[11px] text-amber-800">
                                Superseded records cannot be selected for new evaluations.
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <EvidenceStatusBadge status={ev.verification_status} />
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <Button
              type="submit"
              disabled={submitting || activeCategories.length === 0}
              className="bg-blue-950 text-white hover:bg-blue-900"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Evaluating Case...
                </>
              ) : (
                "Evaluate Case"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {result ? (
        <div ref={resultRef} className="space-y-6 scroll-mt-20">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Decision Result — {result.case_id}</CardTitle>
                <DecisionBadge outcome={result.decision} />
              </div>
              <CardDescription>
                Reason Code: <span className="font-mono">{result.reason_code}</span> · Policy v
                {result.policy_version} · {formatDateTime(result.timestamp)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-slate-700">{result.reason}</p>
              <div>
                <span className="font-medium text-slate-900">Supporting Evidence IDs: </span>
                <span className="font-mono text-xs text-slate-700">
                  {result.evidence_ids.length > 0 ? result.evidence_ids.join(", ") : "None"}
                </span>
              </div>
              {result.missing_fields.length > 0 ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900">
                  <span className="font-medium">Missing Information: </span>
                  {result.missing_fields.join(", ")}
                </div>
              ) : null}
              <div>
                <Link
                  href={`/cases/${result.case_id}`}
                  className="text-xs font-medium text-blue-950 hover:underline"
                >
                  Open full Case Detail &amp; Audit Timeline →
                </Link>
              </div>
            </CardContent>
          </Card>

          {result.verification ? (
            <>
              <ClaimVsFactTable
                claims={result.verification.claim_results}
                verifiedFacts={result.verification.verified_facts}
              />
              <TrustLedger items={result.verification.evaluated_evidence} />
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
