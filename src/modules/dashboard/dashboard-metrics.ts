import type { CaseStatus, DecisionOutcome } from "@/types";

export interface DashboardCaseRow {
  id: string;
  case_reference: string;
  customer_reference: string;
  category: string;
  status: CaseStatus;
  created_at: string;
}

export interface DashboardDecisionRow {
  id: string;
  case_id: string;
  outcome: DecisionOutcome;
  reason_code: string;
  created_at: string;
}

export interface DashboardMetricsResult {
  counts: {
    total_cases: number;
    // Case status buckets (sum === total_cases)
    new_cases: number;
    processing_cases: number;
    pending_reviews: number;
    completed_cases: number;
    archived_cases: number;
    // Latest-decision outcome counts (deduplicated: at most 1 per case)
    approve: number;
    reject: number;
    request_info: number;
    escalate: number;
    decided_cases: number;
  };
  recent_cases: DashboardCaseRow[];
  recent_decisions: Array<DashboardDecisionRow & { case_reference?: string }>;
}

/**
 * Single source of truth for all Overview Dashboard metrics.
 * - Status buckets (`new_cases + processing_cases + pending_reviews + completed_cases + archived_cases`)
 *   always sum to `total_cases`.
 * - `pending_reviews` counts only cases in `needs_review` awaiting human action.
 * - Decision distribution and `recent_decisions` are deduplicated to the latest decision per case.
 */
export function computeDashboardMetrics(
  cases: DashboardCaseRow[],
  decisions: DashboardDecisionRow[],
  recentLimit = 8,
): DashboardMetricsResult {
  const sortedCases = [...cases].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );

  const sortedDecisions = [...decisions].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );

  const caseRefById = new Map(sortedCases.map((c) => [c.id, c.case_reference]));

  // Deduplicate decisions: keep only the newest decision per case_id
  const latestDecisionByCase = new Map<string, DashboardDecisionRow>();
  for (const d of sortedDecisions) {
    if (!latestDecisionByCase.has(d.case_id)) {
      latestDecisionByCase.set(d.case_id, d);
    }
  }
  const uniqueLatestDecisions = Array.from(latestDecisionByCase.values());

  const counts = {
    total_cases: sortedCases.length,
    new_cases: sortedCases.filter((c) => c.status === "new").length,
    processing_cases: sortedCases.filter((c) => c.status === "processing").length,
    pending_reviews: sortedCases.filter((c) => c.status === "needs_review").length,
    completed_cases: sortedCases.filter((c) => c.status === "completed").length,
    archived_cases: sortedCases.filter((c) => c.status === "archived").length,
    approve: uniqueLatestDecisions.filter((d) => d.outcome === "approve").length,
    reject: uniqueLatestDecisions.filter((d) => d.outcome === "reject").length,
    request_info: uniqueLatestDecisions.filter((d) => d.outcome === "request_info").length,
    escalate: uniqueLatestDecisions.filter((d) => d.outcome === "escalate").length,
    decided_cases: uniqueLatestDecisions.length,
  };

  const recentDecisions = uniqueLatestDecisions.slice(0, recentLimit).map((d) => ({
    ...d,
    case_reference: caseRefById.get(d.case_id),
  }));

  return {
    counts,
    recent_cases: sortedCases.slice(0, recentLimit),
    recent_decisions: recentDecisions,
  };
}
