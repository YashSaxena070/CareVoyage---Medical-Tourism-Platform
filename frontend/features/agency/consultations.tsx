"use client";

import Link from "next/link";
import { ReasonDialog } from "@/components/form/action-form";
import { Button } from "@/components/ui/button";
import { ApiTable, RowActions, Stacked } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { Status } from "@/components/workspace/status";
import { useWhen } from "@/hooks/use-when";
import { api } from "@/lib/api";
import { languageName } from "@/lib/format";
import { staffOptions } from "@/lib/labels";
import type { ConsultationView } from "@/types/api";

export function ConsultationState({ c }: { c: ConsultationView }) {
  return <Status value={c.status} label={c.status === "PROPOSED" ? "Patient chooses a time" : undefined} />;
}

/** The agency arranges consultations. What the doctor writes afterwards stays between the doctor, the patient and the hospital. */
export function AgencyConsultations() {
  const when = useWhen();
  return (
    <>
      <PageHead title="Consultations" text={`Video calls of patients with doctors. All times are in your time zone, ${when.zone()}.`} />
      <ApiTable<ConsultationView>
        path="/agency/consultations"
        label="Consultations"
        filters={[
          { name: "upcoming", label: "Show", all: "All consultations", options: [{ value: "true", label: "Only upcoming ones" }] },
          { name: "status", label: "Status", all: "Every status", options: staffOptions(["PROPOSED", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"]) },
        ]}
        empty="No consultation matches"
        columns={[
          {
            head: "Patient",
            cell: (c) => (
              <Stacked
                main={
                  <Link href={`/coordinator/inquiries/${c.inquiryId}`} className="font-semibold text-navy-950 hover:text-teal-700 hover:underline">
                    {c.patientName}
                  </Link>
                }
                sub={c.treatmentName}
              />
            ),
          },
          { head: "Doctor", cell: (c) => <Stacked main={c.doctorName} sub={c.hospitalName} /> },
          { head: "Time", cell: (c) => (c.scheduledStart ? when.dateTime(c.scheduledStart) : `${c.offeredSlots.length} times offered`) },
          { head: "Language", cell: (c) => <Stacked main={languageName(c.language)} sub={c.interpreterRequired && "Interpreter needed"} /> },
          { head: "Status", cell: (c) => <ConsultationState c={c} /> },
          {
            head: "Action",
            end: true,
            cell: (c) =>
              c.status === "PROPOSED" || c.status === "SCHEDULED" ? (
                <RowActions>
                  <ReasonDialog
                    trigger={
                      <Button variant="ghost" size="sm" aria-label={`Cancel the consultation of ${c.patientName}`}>
                        Cancel
                      </Button>
                    }
                    title={`Cancel the consultation of ${c.patientName}?`}
                    text="The patient, the doctor and the hospital read your reason."
                    label="Reason"
                    submit="Cancel it"
                    danger
                    onSubmit={(reason) => api.post(`/consultations/${c.id}/cancel`, { reason })}
                    done="Everybody was informed"
                  />
                </RowActions>
              ) : (
                "–"
              ),
          },
        ]}
      />
    </>
  );
}
