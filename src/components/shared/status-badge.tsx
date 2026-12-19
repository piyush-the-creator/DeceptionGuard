import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  ShieldAlert,
  WifiOff,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { DecisionOutcome, EvidenceStatus } from "@/types";

const DECISION_STYLES: Record<
  DecisionOutcome,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  approve: {
    label: "Approve",
    className: "border-green-200 bg-green-50 text-green-800",
    Icon: CheckCircle2,
  },
  reject: {
    label: "Reject",
    className: "border-red-200 bg-red-50 text-red-800",
    Icon: XCircle,
  },
  request_info: {
    label: "Request Info",
    className: "border-amber-200 bg-amber-50 text-amber-800",
    Icon: HelpCircle,
  },
  escalate: {
    label: "Escalate",
    className: "border-purple-200 bg-purple-50 text-purple-800",
    Icon: ShieldAlert,
  },
};

export function DecisionBadge({ outcome }: { outcome: DecisionOutcome }) {
  const cfg = DECISION_STYLES[outcome] ?? DECISION_STYLES.escalate;
  const Icon = cfg.Icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        cfg.className,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

const EVIDENCE_STYLES: Record<
  EvidenceStatus,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  verified: {
    label: "Verified",
    className: "border-green-200 bg-green-50 text-green-800",
    Icon: CheckCircle2,
  },
  unverified: {
    label: "Unverified",
    className: "border-slate-200 bg-slate-100 text-slate-700",
    Icon: Clock,
  },
  invalid: {
    label: "Invalid",
    className: "border-red-200 bg-red-50 text-red-800",
    Icon: XCircle,
  },
  contradicted: {
    label: "Contradicted",
    className: "border-red-200 bg-red-50 text-red-800",
    Icon: AlertTriangle,
  },
  not_found: {
    label: "Not Found",
    className: "border-amber-200 bg-amber-50 text-amber-800",
    Icon: HelpCircle,
  },
  source_unavailable: {
    label: "Source Unavailable",
    className: "border-slate-300 bg-slate-100 text-slate-700",
    Icon: WifiOff,
  },
  superseded: {
    label: "Superseded",
    className: "border-slate-200 bg-slate-100 text-slate-600",
    Icon: Clock,
  },
  expired: {
    label: "Expired",
    className: "border-amber-200 bg-amber-50 text-amber-800",
    Icon: Clock,
  },
  requires_review: {
    label: "Requires Review",
    className: "border-purple-200 bg-purple-50 text-purple-800",
    Icon: ShieldAlert,
  },
};

export function EvidenceStatusBadge({ status }: { status: EvidenceStatus }) {
  const cfg = EVIDENCE_STYLES[status] ?? EVIDENCE_STYLES.unverified;
  const Icon = cfg.Icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        cfg.className,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
