import { describe, it, expect } from "vitest";
import {
  computeDashboardMetrics,
  type DashboardCaseRow,
  type DashboardDecisionRow,
} from "@/modules/dashboard/dashboard-metrics";

describe("Dashboard Metrics (Fix 1)", () => {
  it("reconciles status buckets to total_cases and deduplicates decisions per case", () => {
    const cases: DashboardCaseRow[] = [
      {
        id: "c1",
        case_reference: "CASE-1",
        customer_reference: "CUST-1",
        category: "refund",
        status: "completed",
        created_at: "2026-12-19T10:00:00Z",
      },
      {
        id: "c2",
        case_reference: "CASE-2",
        customer_reference: "CUST-2",
        category: "refund",
        status: "completed",
        created_at: "2026-12-19T11:00:00Z",
      },
      {
        id: "c3",
        case_reference: "CASE-3",
        customer_reference: "CUST-3",
        category: "cancellation",
        status: "needs_review",
        created_at: "2026-12-19T12:00:00Z",
      },
      {
        id: "c4",
        case_reference: "CASE-4",
        customer_reference: "CUST-4",
        category: "refund",
        status: "new",
        created_at: "2026-12-19T13:00:00Z",
      },
    ];

    // c2 was evaluated twice (first request_info, later reject) — only latest should count!
    const decisions: DashboardDecisionRow[] = [
      {
        id: "d1",
        case_id: "c1",
        outcome: "approve",
        reason_code: "POLICY_ELIGIBLE",
        created_at: "2026-12-19T10:05:00Z",
      },
      {
        id: "d2-old",
        case_id: "c2",
        outcome: "request_info",
        reason_code: "MISSING_INFORMATION",
        created_at: "2026-12-19T11:05:00Z",
      },
      {
        id: "d2-new",
        case_id: "c2",
        outcome: "reject",
        reason_code: "POLICY_VIOLATION",
        created_at: "2026-12-19T11:10:00Z",
      },
      {
        id: "d3",
        case_id: "c3",
        outcome: "escalate",
        reason_code: "RECORD_CONFLICT",
        created_at: "2026-12-19T12:05:00Z",
      },
    ];

    const metrics = computeDashboardMetrics(cases, decisions);

    expect(metrics.counts.total_cases).toBe(4);
    expect(
      metrics.counts.new_cases +
        metrics.counts.processing_cases +
        metrics.counts.pending_reviews +
        metrics.counts.completed_cases +
        metrics.counts.archived_cases,
    ).toBe(metrics.counts.total_cases);

    // Pending reviews only counts needs_review (c3), not new (c4) or completed (c1, c2)
    expect(metrics.counts.pending_reviews).toBe(1);
    expect(metrics.counts.new_cases).toBe(1);
    expect(metrics.counts.completed_cases).toBe(2);

    // Deduplicated latest decisions: 1 approve (c1), 1 reject (c2), 0 request_info, 1 escalate (c3)
    expect(metrics.counts.approve).toBe(1);
    expect(metrics.counts.reject).toBe(1);
    expect(metrics.counts.request_info).toBe(0);
    expect(metrics.counts.escalate).toBe(1);
    expect(metrics.counts.decided_cases).toBe(3);

    // Recent decisions must not contain duplicate case_id rows
    const decisionCaseIds = metrics.recent_decisions.map((d) => d.case_id);
    expect(new Set(decisionCaseIds).size).toBe(decisionCaseIds.length);
    expect(metrics.recent_decisions[0].case_id).toBe("c3");
    expect(metrics.recent_cases[0].customer_reference).toBe("CUST-4");
  });
});
