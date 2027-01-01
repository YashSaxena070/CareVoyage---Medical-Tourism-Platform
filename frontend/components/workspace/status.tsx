import { staffLabel } from "@/lib/labels";
import { cn } from "@/lib/utils";

export type Tone = "good" | "active" | "waiting" | "bad" | "quiet";

const GROUPS: Record<Exclude<Tone, "quiet">, string> = {
  good: "VERIFIED APPROVED ACCEPTED SELECTED CONFIRMED COMPLETED PAID CAPTURED PUBLISHED DONE ACTIVE ADMITTED DISCHARGED CONSENTED DELIVERED LIVE SUITABLE PRESENT CONVERTED ARRIVED PROCESSED",
  active:
    "UNDER_REVIEW IN_PROGRESS WITH_HOSPITAL CONSULTATION FORWARDED SENT SCHEDULED CONSULTATION_SCHEDULED PROCESSING BOOKED QUOTED CONSULTED IN_TREATMENT READY_TO_FORWARD CONTACTED QUEUED OFFERED ISSUED AUTHORIZED TEST_MODE RESPONDED",
  waiting:
    "PENDING SUBMITTED DOCUMENTS_REQUIRED AWAITING_CONSENT PROPOSED CONSULTATION_PROPOSED RESUBMISSION_REQUIRED PENDING_REVIEW REQUESTED PARTIALLY_PAID FURTHER_TESTS_REQUIRED OUTDATED NEW OPEN PENDING_EMAIL CREATED PLANNING RECEIVED",
  bad: "REJECTED DECLINED FAILED SUSPENDED MISSING NO_SHOW NOT_SUITABLE UNREACHABLE EXPIRED URGENT",
};
const TONES = Object.fromEntries(Object.entries(GROUPS).flatMap(([tone, codes]) => codes.split(/\s+/).map((code) => [code, tone]))) as Record<string, Tone>;

const DOT: Record<Tone, string> = {
  good: "bg-green-600",
  active: "border-2 border-brand-600 bg-white",
  waiting: "bg-chart-2",
  bad: "bg-red-700",
  quiet: "border-2 border-chart-muted bg-white",
};

/** A stop on the route: the dot shows at a glance what the words say. */
export function Status({ value, label, tone, className }: { value: string; label?: string; tone?: Tone; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm font-medium text-ink-900", className)}>
      <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full", DOT[tone ?? TONES[value] ?? "quiet"])} />
      {label ?? staffLabel(value)}
    </span>
  );
}
