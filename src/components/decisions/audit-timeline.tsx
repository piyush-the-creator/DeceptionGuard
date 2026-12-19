import { CheckCircle2, Circle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AuditEvent } from "@/types";

const PIPELINE_STAGES = [
  { key: "case_created", label: "Case Submitted" },
  { key: "claim_extraction_completed", label: "Claims Extracted" },
  { key: "evidence_loaded", label: "Evidence Retrieved" },
  { key: "policy_evaluated", label: "Policy Evaluated" },
  { key: "exception_checked", label: "Exception Checked" },
  { key: "decision_generated", label: "Decision Generated" },
  { key: "human_review_completed", label: "Review Completed" },
];

export function DecisionAuditTimeline({ events }: { events: AuditEvent[] }) {
  const recordedTypes = new Set(events.map((e) => e.event_type));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Decision Audit Timeline</CardTitle>
        <CardDescription>End-to-end processing stages and chronological event trace</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {PIPELINE_STAGES.map((stage) => {
            const done = recordedTypes.has(stage.key as AuditEvent["event_type"]);
            return (
              <div
                key={stage.key}
                className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
              >
                {done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                )}
                <span className={done ? "font-medium text-slate-900" : "text-slate-400"}>
                  {stage.label}
                </span>
              </div>
            );
          })}
        </div>

        {events.length > 0 ? (
          <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
            {events.map((ev) => (
              <li key={ev.id} className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-blue-950">
                    {ev.event_type}
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(ev.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-slate-700">{ev.event_description}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-slate-500">No chronological audit events recorded yet.</p>
        )}
      </CardContent>
    </Card>
  );
}
