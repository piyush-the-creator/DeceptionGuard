const DEMO_CASE_PREFIXES = ["CASE-DEMO-"];
const DEMO_EVIDENCE_CODES = new Set([
  "POL-001",
  "PUR-101",
  "PUR-102",
  "EXC-REG-EMPTY",
  "EXC-REG-DOWN",
  "EXC-201",
]);

export function isDemoReference(ref: string | null | undefined): boolean {
  if (!ref) return false;
  return (
    DEMO_CASE_PREFIXES.some((prefix) => ref.startsWith(prefix)) ||
    DEMO_EVIDENCE_CODES.has(ref)
  );
}

export function DemoBadge() {
  return (
    <span className="inline-flex items-center rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
      Demo
    </span>
  );
}
