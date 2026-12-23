"use client";

import { ApiTable, Stacked } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { useWhen } from "@/hooks/use-when";
import type { CaseRow, CaseStatus } from "@/types/api";
import { CASE_API, caseLabel, CaseState, type CareArea } from "./shared";

const STATES: Record<CareArea, CaseStatus[]> = {
  hospital: ["FORWARDED", "ACCEPTED", "CONSULTATION_PROPOSED", "CONSULTATION_SCHEDULED", "CONSULTED", "QUOTED", "SELECTED", "ADMITTED", "DISCHARGED", "DECLINED", "NOT_SELECTED", "WITHDRAWN"],
  doctor: ["ACCEPTED", "CONSULTATION_PROPOSED", "CONSULTATION_SCHEDULED", "CONSULTED", "QUOTED", "SELECTED", "ADMITTED", "DISCHARGED", "DECLINED", "NOT_SELECTED", "WITHDRAWN"],
};

export function CaseList({ area }: { area: CareArea }) {
  const when = useWhen();
  return (
    <>
      <PageHead title="Cases" text={area === "hospital" ? "Patients who allowed your hospital to review their records." : "Patients whose cases your hospital gave to you."} />
      <ApiTable<CaseRow>
        path={CASE_API[area]}
        label="Cases"
        search="Patient or reference"
        filters={[{ name: "status", label: "Status", all: "Every status", options: STATES[area].map((value) => ({ value, label: caseLabel(value) })) }]}
        href={(c) => `/${area}/cases/${c.id}`}
        empty="No case matches"
        columns={[
          { head: "Patient", cell: (c) => c.patientName },
          { head: "Country", cell: (c) => c.countryName },
          { head: "Treatment", cell: (c) => <Stacked main={c.treatmentName} sub={c.reference} /> },
          ...(area === "hospital" ? [{ head: "Doctor", cell: (c: CaseRow) => c.doctorName ?? "Not assigned" }] : []),
          { head: "Received", cell: (c) => when.date(c.forwardedAt), className: "whitespace-nowrap" },
          { head: "Status", cell: (c) => <CaseState status={c.status} /> },
        ]}
      />
    </>
  );
}
