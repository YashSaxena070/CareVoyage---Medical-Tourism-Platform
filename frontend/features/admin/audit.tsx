"use client";

import Link from "next/link";
import { ApiTable, Stacked } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { useWhen } from "@/hooks/use-when";
import { words } from "@/lib/format";
import { isRole, ROLE_NAMES } from "@/lib/roles";
import { dayIn } from "@/lib/time";
import type { AuditEntry } from "@/types/api";

/** The kinds of records in the audit trail, in the words of the menu. */
const AREAS: Record<string, string> = {
  user: "Accounts",
  role: "Permissions",
  patient: "Patients",
  identity_verification: "Identity checks",
  medical_document: "Documents",
  consent: "Consents",
  treatment_inquiry: "Inquiries",
  inquiry_hospital: "Hospital cases",
  consultation: "Consultations",
  treatment_assessment: "Assessments",
  quotation: "Quotations",
  follow_up: "Follow-ups",
  message: "Messages",
  internal_note: "Internal notes",
  task: "Tasks",
  lead: "Website enquiries",
  coordinator: "Coordinators",
  travel_itinerary: "Travel plans",
  travel_booking: "Travel bookings",
  accommodation: "Places to stay",
  invoice: "Invoices",
  payment: "Payments",
  refund: "Refunds",
  hospital: "Hospitals",
  hospital_package: "Packages",
  hospital_accreditation: "Certificates",
  doctor: "Doctors",
  treatment: "Treatments",
  treatment_benchmark: "Price benchmarks",
  travel_cost_estimate: "Travel costs",
  review: "Patient reviews",
  currency_rate: "Exchange rates",
  system_setting: "Settings",
};
const AREA_OPTIONS = Object.entries(AREAS)
  .map(([value, label]) => ({ value, label }))
  .sort((a, b) => a.label.localeCompare(b.label));

export function AuditTrail() {
  const when = useWhen();
  const today = dayIn(when.timeZone);
  return (
    <>
      <PageHead title="Audit trail" text={`Who did what, and when. Nobody can change or delete an entry, not even an administrator. Times are in ${when.zone()}.`} />
      <ApiTable<AuditEntry>
        path="/admin/audit-logs"
        label="Audit trail"
        search="Person or text"
        filters={[
          { name: "entityType", label: "Area", all: "Every area", options: AREA_OPTIONS },
          { name: "from", label: "From", date: true, max: today },
          { name: "to", label: "To", date: true, max: today },
        ]}
        fixed={{ zone: when.timeZone }}
        size={50}
        empty="No entry matches"
        columns={[
          { head: "Time", cell: (e) => when.dateTime(e.createdAt), className: "whitespace-nowrap" },
          { head: "Person", cell: (e) => <Stacked main={<span className="font-medium text-navy-950">{e.actorName ?? "System"}</span>} sub={isRole(e.actorRole) ? ROLE_NAMES[e.actorRole] : "Automatic"} /> },
          { head: "Action", cell: (e) => <Stacked main={words(e.action)} sub={e.summary} />, className: "md:min-w-72" },
          {
            head: "Record",
            cell: (e) => (
              <Stacked
                main={AREAS[e.entityType] ?? words(e.entityType)}
                sub={
                  e.patientId && (
                    <Link href={`/coordinator/patients/${e.patientId}`} className="font-medium text-teal-700 hover:underline">
                      Open the patient
                    </Link>
                  )
                }
              />
            ),
          },
          { head: "Network address", cell: (e) => e.ipAddress || "–", className: "whitespace-nowrap" },
        ]}
      />
    </>
  );
}
