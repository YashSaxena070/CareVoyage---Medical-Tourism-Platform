"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ConfirmButton, FormDialog, ReasonDialog } from "@/components/form/action-form";
import { SelectField } from "@/components/form/fields";
import { Facts } from "@/components/site/section";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/workspace/data-table";
import { DocumentList, UploadForm } from "@/components/workspace/documents";
import { Notice, PageHead, Panel } from "@/components/workspace/page";
import { Loaded, PageSkeleton } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { api } from "@/lib/api";
import { inr, languageName } from "@/lib/format";
import type { CaseDetail, CaseStatus, ConsultationView, DoctorProfileView, PageResponse, QuotationView } from "@/types/api";
import { doctorChoice } from "@/validations/staff";
import { ConsultationCard, ProposeDialog } from "./consultations";
import { FollowUpDialog } from "./follow-ups";
import { QuotationState } from "./quotations";
import { CASE_API, CaseState, type CareArea } from "./shared";

const ENDED = "This case has ended.";
const NEXT: Record<CareArea, Partial<Record<CaseStatus, string>>> = {
  hospital: {
    FORWARDED: "Read the records and decide whether your hospital can take this case. A doctor of yours then continues with it.",
    ACCEPTED: "Offer the patient a few times for a video consultation.",
    CONSULTATION_PROPOSED: "The patient is choosing one of the offered times.",
    CONSULTATION_SCHEDULED: "The consultation is booked. The doctor writes an assessment afterwards.",
    CONSULTED: "The assessment is ready. Prepare the quotation on this basis.",
    QUOTED: "The patient has your quotation. Confirm it, if you have not done so yet.",
    SELECTED: "The patient chose your hospital. Record the admission when the patient arrives.",
    ADMITTED: "Record the start of the treatment. At the end, upload the discharge summary and record the discharge.",
    DISCHARGED: "The treatment is finished. You can still add papers for the patient.",
  },
  doctor: {
    ACCEPTED: "Read the records, then offer the patient a few times for a video consultation.",
    CONSULTATION_PROPOSED: "The patient is choosing one of the offered times.",
    CONSULTATION_SCHEDULED: "The consultation is booked. Write your assessment afterwards.",
    CONSULTED: "Your assessment is done. The hospital prepares the quotation.",
    QUOTED: "Confirm the quotation, if it fits your treatment plan.",
    SELECTED: "The patient chose your hospital and is planning the journey.",
    ADMITTED: "The patient is in treatment. You can already plan the follow-up.",
    DISCHARGED: "Plan follow-ups to see how the patient recovers.",
  },
};

function HospitalActions({ c }: { c: CaseDetail }) {
  const { id, status, doctorId, preferredLanguage } = c.summary;
  const path = `/hospital/inquiries/${id}`;
  const fresh = status === "FORWARDED";
  const doctors = useApi<PageResponse<DoctorProfileView>>(fresh || status === "ACCEPTED" ? "/hospital/doctors" : null, { params: { size: 100 } });
  const verified = doctors.data?.items.filter((d) => d.status === "VERIFIED") ?? [];
  return (
    <>
      {(fresh || status === "ACCEPTED") && (
        <FormDialog
          trigger={<Button variant={fresh ? "default" : "outline"}>{fresh ? "Accept the case" : "Change the doctor"}</Button>}
          title={fresh ? "Accept this case" : "Change the doctor"}
          text="The doctor sees the records and leads the consultation."
          schema={doctorChoice}
          values={{ doctorId: doctorId ?? "" }}
          onSubmit={(v) => api.post<CaseDetail>(`${path}/accept`, v)}
          submit={fresh ? "Accept" : "Save"}
          done="The doctor was informed"
        >
          {({ control }) => (
            <SelectField control={control} name="doctorId" label="Doctor" placeholder="Choose a doctor" hint="Only doctors with checked credentials can take cases." options={verified.map((d) => ({ value: d.id, label: `${d.fullName}, ${d.headline}` }))} />
          )}
        </FormDialog>
      )}
      {(status === "CONSULTED" || status === "QUOTED") && (
        <Button asChild variant={status === "QUOTED" ? "outline" : "default"}>
          <Link href={`/hospital/quotations/new?case=${id}`}>{status === "QUOTED" ? "Write a new version" : "Write the quotation"}</Link>
        </Button>
      )}
      {(status === "ACCEPTED" || status === "CONSULTED") && doctorId && (
        <ProposeDialog area="hospital" caseId={id} doctorId={doctorId} language={preferredLanguage} again={status === "CONSULTED"} />
      )}
      {status === "SELECTED" && (
        <ConfirmButton
          trigger={<Button>Record the admission</Button>}
          title="Has the patient arrived at your hospital?"
          text="The patient and the agency are informed."
          confirm="Record it"
          onConfirm={() => api.post(`${path}/admit`)}
          done="The admission was recorded"
        />
      )}
      {status === "ADMITTED" && !c.treatmentStartedAt && (
        <ConfirmButton
          trigger={<Button>Start the treatment</Button>}
          title="Has the treatment started?"
          text="The patient and the agency see it in the journey."
          confirm="Record it"
          onConfirm={() => api.post(`${path}/start-treatment`)}
          done="The start of the treatment was recorded"
        />
      )}
      {status === "ADMITTED" && (
        <ConfirmButton
          trigger={<Button variant={c.treatmentStartedAt ? "default" : "outline"}>Record the discharge</Button>}
          title="Has the patient left your hospital?"
          text="The patient receives the discharge papers and the follow-up begins."
          confirm="Record it"
          onConfirm={() => api.post(`${path}/discharge`)}
          done="The discharge was recorded"
        />
      )}
      {["FORWARDED", "ACCEPTED", "CONSULTATION_PROPOSED", "CONSULTATION_SCHEDULED", "CONSULTED"].includes(status) && (
        <ReasonDialog
          trigger={<Button variant="ghost">Decline the case</Button>}
          title="Decline this case?"
          text="The patient and the agency read your reason. Your access to the records ends at once."
          label="Reason"
          submit="Decline"
          danger
          onSubmit={(reason) => api.post(`${path}/decline`, { reason })}
          done="The case was declined"
        />
      )}
    </>
  );
}

function DoctorActions({ c, quotation }: { c: CaseDetail; quotation?: QuotationView }) {
  const { id, status, doctorId, preferredLanguage } = c.summary;
  return (
    <>
      {(status === "ACCEPTED" || status === "CONSULTED") && doctorId && (
        <ProposeDialog area="doctor" caseId={id} doctorId={doctorId} language={preferredLanguage} again={status === "CONSULTED"} />
      )}
      {status === "QUOTED" && quotation && (
        <Button asChild>
          <Link href={`/doctor/quotations/${quotation.id}`}>Open the quotation</Link>
        </Button>
      )}
      {(status === "ADMITTED" || status === "DISCHARGED") && <FollowUpDialog path={`/doctor/cases/${id}/follow-ups`} />}
    </>
  );
}

export function CaseView({ area, id }: { area: CareArea; id: string }) {
  const when = useWhen();
  const query = useApi<CaseDetail>(`${CASE_API[area]}/${id}`);
  const consultations = useApi<PageResponse<ConsultationView>>(`/${area}/consultations`, { params: { caseId: id, size: 20 } });
  const quotations = useApi<PageResponse<QuotationView>>(`/${area}/quotations`, { params: { caseId: id, size: 20 } });
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(c) => {
        const s = c.summary;
        const facts: [string, ReactNode][] = [
          ...(c.patientNumber ? ([["Patient number", c.patientNumber]] as [string, ReactNode][]) : []),
          ...(c.patientAge != null ? ([["Age", c.patientAge]] as [string, ReactNode][]) : []),
          ["Country", s.countryName],
          ["Language", languageName(s.preferredLanguage)],
          ["Preferred start", s.preferredDate ? when.date(s.preferredDate) : "Not given"],
          ["Doctor", s.doctorName ?? "Not assigned"],
          ["Received", when.date(s.forwardedAt)],
          ...(c.admittedAt ? ([["Admitted", when.date(c.admittedAt)]] as [string, ReactNode][]) : []),
          ...(c.treatmentStartedAt ? ([["Treatment started", when.date(c.treatmentStartedAt)]] as [string, ReactNode][]) : []),
          ...(c.dischargedAt ? ([["Discharged", when.date(c.dischargedAt)]] as [string, ReactNode][]) : []),
        ];
        return (
          <>
            <PageHead back={{ href: `/${area}/cases`, label: "All cases" }} title={s.patientName} text={`${s.treatmentName} · ${s.reference}`} />
            {!s.consentActive && (
              <Notice tone="bad" title="The patient has withdrawn the permission" className="mb-6">
                Records of this case can no longer be opened.
              </Notice>
            )}
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="min-w-0 space-y-6">
                <section className="rounded-xl bg-brand-50 p-5 ring-1 ring-brand-700/15 ring-inset sm:p-6">
                  <CaseState status={s.status} />
                  <p className="mt-2 max-w-2xl leading-7">{NEXT[area][s.status] ?? ENDED}</p>
                  {c.declineReason && <p className="mt-1 text-sm leading-6 text-slate">Reason: {c.declineReason}</p>}
                  {s.consentActive && <div className="mt-4 flex flex-wrap gap-2 empty:hidden">{area === "hospital" ? <HospitalActions c={c} /> : <DoctorActions c={c} quotation={quotations.data?.items.find((q) => q.status === "SENT")} />}</div>}
                </section>
                {!!consultations.data?.items.length && (
                  <section>
                    <h2 className="mb-4 text-lg font-semibold">Consultations</h2>
                    <div className="space-y-4">
                      {consultations.data.items.map((x) => (
                        <ConsultationCard key={x.id} c={x} area={area} inCase />
                      ))}
                    </div>
                  </section>
                )}
                {!!quotations.data?.items.length && (
                  <section>
                    <h2 className="mb-4 text-lg font-semibold">Quotations</h2>
                    <DataTable
                      label="Quotations"
                      rows={quotations.data.items}
                      href={(q) => `/${area}/quotations/${q.id}`}
                      columns={[
                        { head: "Quotation", cell: (q) => q.reference, className: "whitespace-nowrap" },
                        { head: "Valid until", cell: (q) => when.date(q.validUntil) },
                        { head: "Status", cell: (q) => <QuotationState q={q} /> },
                        { head: "Total", end: true, cell: (q) => inr(q.totalInr) },
                      ]}
                    />
                  </section>
                )}
                {c.medicalHistory && (
                  <Panel title="Medical history" text="In the patient's own words">
                    <p dir="auto" className="max-w-3xl leading-7 whitespace-pre-line">
                      {c.medicalHistory}
                    </p>
                  </Panel>
                )}
                <Panel title="Documents" text="Every time a file is opened, this is recorded for the patient.">
                  <DocumentList documents={c.documents} empty="No documents to show" />
                </Panel>
                {area === "hospital" && s.consentActive && (s.status === "ADMITTED" || s.status === "DISCHARGED") && (
                  <Panel title="Add papers for the patient" text="The patient finds them in the own records.">
                    <UploadForm path={`/hospital/inquiries/${id}/documents`} types={["DISCHARGE_SUMMARY", "TREATMENT_RECORD", "FOLLOW_UP_DOCUMENT"]} withDate />
                  </Panel>
                )}
              </div>
              <Panel title="Patient">
                <Facts items={facts} />
              </Panel>
            </div>
          </>
        );
      }}
    </Loaded>
  );
}
