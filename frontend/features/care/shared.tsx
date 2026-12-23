import { Status } from "@/components/workspace/status";
import { staffLabel } from "@/lib/labels";
import type { CaseStatus } from "@/types/api";

/** Hospital staff and doctors work on the same cases. The backend gives each of them addresses of their own. */
export type CareArea = "hospital" | "doctor";
export const CASE_API: Record<CareArea, string> = { hospital: "/hospital/inquiries", doctor: "/doctor/cases" };

const LABELS: Partial<Record<CaseStatus, string>> = {
  FORWARDED: "New, please review",
  SELECTED: "Chosen by the patient",
  ADMITTED: "In treatment",
  WITHDRAWN: "Ended by the patient",
};
export const caseLabel = (status: CaseStatus) => LABELS[status] ?? staffLabel(status);

export const CaseState = ({ status }: { status: CaseStatus }) => <Status value={status} label={caseLabel(status)} tone={status === "FORWARDED" ? "waiting" : undefined} />;
