"use client";

import { Tag } from "@/components/site/tags";
import { ApiTable, Stacked } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { useAccount } from "@/components/workspace/session";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { number } from "@/lib/format";
import type { AgencyPatientRow, CountryView } from "@/types/api";
import { IDENTITY_OPTIONS, IdentityState, JOURNEY, JOURNEY_OPTIONS, STAGE_OPTIONS, STAGES } from "./shared";

export function PatientList() {
  const when = useWhen();
  const all = useAccount().permissions.includes("patient.assign");
  const countries = useApi<CountryView[]>("/public/countries");
  return (
    <>
      <PageHead title="Patients" text={all ? "Everybody who has registered." : "Patients who are assigned to you."} />
      <ApiTable<AgencyPatientRow>
        path="/agency/patients"
        label="Patients"
        search="Name, email, patient or case number"
        filters={[
          { name: "stage", label: "Step", all: "Every step", options: STAGE_OPTIONS },
          { name: "status", label: "Journey", all: "Any", options: JOURNEY_OPTIONS },
          { name: "verification", label: "Identity", all: "Any", options: IDENTITY_OPTIONS },
          { name: "country", label: "Country", all: "Every country", options: (countries.data ?? []).map((c) => ({ value: c.code, label: c.name })) },
          ...(all ? [{ name: "unassigned", label: "Coordinator", all: "Any", options: [{ value: "true", label: "Not assigned" }] }] : []),
        ]}
        href={(p) => `/coordinator/patients/${p.id}`}
        empty="No patient matches"
        columns={[
          { head: "Patient", cell: (p) => <Stacked main={p.fullName} sub={p.caseId} /> },
          { head: "Country", cell: (p) => p.countryName },
          {
            head: "Step",
            cell: (p) => (
              <Stacked
                main={STAGES[p.journeyStage].title}
                sub={p.stageLate ? <Tag className="bg-amber-50 text-amber-700">Longer than planned</Tag> : p.journeyStatus === "ON_HOLD" || p.journeyStatus === "CANCELLED" ? JOURNEY[p.journeyStatus] : `since ${when.date(p.stageSince)}`}
              />
            ),
          },
          { head: "Identity", cell: (p) => <IdentityState status={p.verificationStatus} /> },
          ...(all ? [{ head: "Coordinator", cell: (p: AgencyPatientRow) => p.coordinatorName ?? <span className="font-medium text-amber-700">Not assigned</span> }] : []),
          {
            head: "To do",
            cell: (p) => {
              const parts = [p.documentsToReview > 0 && `${number(p.documentsToReview)} to check`, p.unreadMessages > 0 && `${number(p.unreadMessages)} unread`, p.openTasks > 0 && `${number(p.openTasks)} open ${p.openTasks === 1 ? "task" : "tasks"}`].filter(Boolean);
              return parts.length ? parts.join(", ") : "–";
            },
          },
          { head: "Registered", cell: (p) => when.date(p.registeredAt), className: "whitespace-nowrap" },
        ]}
      />
    </>
  );
}
