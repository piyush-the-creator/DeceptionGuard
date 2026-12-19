import { CheckCircle2, Circle, Clock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils/dates";
import type { AuditEvent } from "@/types";

const PIPELINE_STAGES = [
  { key: "case_created", label: "Case Submitted" },
  { key: "claim_extraction_completed", label: "Claims Extracted" },
  { key: "evidence_loaded", label: "Evidence Retrieved" },
  { key: "policy_evaluated", label: "Policy Evaluated" },
  { key: "exception_checked", label: "Exception Checked" },
  { key: "decision_generated", label: "Decision Generated" },
  { key: "human_review_completed", label: "Review Completed" },
] as const;

function isStageDone(key: string, recordedTypes: Set<string>): boolean {
  if (recordedTypes.has(key)) return true;
  // Backwards-compatibility: if decision_generated exists, earlier deterministic stages ran
  if (
    (key === "policy_evaluated" || key === "exception_checked") &&
    recordedTypes.has("decision_generated")
  ) {
    return true;
  }
  if (key === "claim_extraction_completed" && recordedTypes.has("claim_extraction_failed")) {
    return true;
  }
  return false;
}

export function DecisionAuditTimeline({
  events,
  caseStatus,
}: {
  events: AuditEvent[];
  caseStatus?: string;
}) {
  const recordedTypes = new Set<string>(events.map((e) => e.event_type));
  if (caseStatus) {
    recordedTypes.add("case_created");
  }
  if (caseStatus === "completed") {
    // If completed by engine without needing human review, review stage is N/A or complete
  }

  const firstIncompleteIndex = PIPELINE_STAGES.findIndex(
    (stage) => !isStageDone(stage.key, recordedTypes),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Decision Audit Timeline</CardTitle>
        <CardDescription>End-to-end processing stages and chronological event trace</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {PIPELINE_STAGES.map((stage, idx) => {
            const done = isStageDone(stage.key, recordedTypes);
            const isCurrent = idx === firstIncompleteIndex;

            return (
              <div
                key={stage.key}
                className={
                  done
                    ? "flex items-center gap-2 rounded-md border border-green-200 bg-green-50/60 px-2.5 py-2 text-xs"
                    : isCurrent
                      ? "flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50/60 px-2.5 py-2 text-xs"
                      : "flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
                }
              >
                {done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
                ) : isCurrent ? (
                  <Clock className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                )}
                <span
                  className={
                    done
                      ? "font-medium text-slate-900"
                      : isCurrent
                        ? "font-medium text-blue-950"
                        : "text-slate-400"
                  }
                >
                  {stage.label}
                </span>
              </div>
            );
          })}
        </div>

        {events.length > 0 ? (
          <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
            {events.map((ev) => {
              const hasMetadata =
                ev.metadata && Object.keys(ev.metadata).length > 0;
              return (
                <li key={ev.id} className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-blue-950">
                      {ev.event_type.replace(/_/g, " ")}
                    </span>
                    <span className="text-xs text-slate-600">
                      {formatDateTime(ev.created_at)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{ev.event_description}</p>
                  {hasMetadata ? (
                    <details className="text-xs text-slate-600">
                      <summary className="cursor-pointer select-none hover:text-slate-700">
                        Technical details
                      </summary>
                      <pre className="mt-1 overflow-x-auto rounded bg-slate-100 p-2 font-mono text-[11px] text-slate-700">
                        {JSON.stringify(ev.metadata, null, 2)}
                      </pre>
                    </details>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="text-sm text-slate-500">No chronological audit events recorded yet.</p>
        )}
      </CardContent>
    </Card>
  );
}
