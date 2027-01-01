"use client";

import Link from "next/link";
import { ActionButton, FormDialog, ReasonDialog } from "@/components/form/action-form";
import { ChecksField } from "@/components/form/choices";
import { TextareaField } from "@/components/form/fields";
import { Facts } from "@/components/site/section";
import { Button } from "@/components/ui/button";
import { ApiTable, DataTable, Stacked } from "@/components/workspace/data-table";
import { DocumentList } from "@/components/workspace/documents";
import { Notice, PageHead, Panel, Section } from "@/components/workspace/page";
import { Empty, Loaded, PageSkeleton } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { caseLabel } from "@/features/care/shared";
import { QuotationState } from "@/features/care/quotations";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { inr, languageName } from "@/lib/format";
import { staffLabel } from "@/lib/labels";
import type { InquiryChecklist, InquiryDetail, InquiryStatus, InquirySummary, PageResponse, QuotationView } from "@/types/api";
import { documentsSchema, hospitalsSchema } from "@/validations/agency";
import { Checklist, missingLines } from "./checklist";
import { ExtractionDialog } from "./extraction";
import { IdentityState, ReviewButtons, useHospitals } from "./shared";

const STATES: InquiryStatus[] = ["SUBMITTED", "DOCUMENTS_REQUIRED", "AWAITING_CONSENT", "READY_TO_FORWARD", "WITH_HOSPITAL", "CONSULTATION", "QUOTED", "ACCEPTED", "IN_TREATMENT", "COMPLETED", "CLOSED", "CANCELLED"];
const LABELS: Partial<Record<InquiryStatus, string>> = { SUBMITTED: "New, please review", DOCUMENTS_REQUIRED: "Waiting for documents", CANCELLED: "Cancelled by the patient" };
const inquiryLabel = (status: InquiryStatus) => LABELS[status] ?? staffLabel(status);
export const InquiryState = ({ status }: { status: InquiryStatus }) => <Status value={status} label={inquiryLabel(status)} />;

export function InquiryList() {
  const when = useWhen();
  return (
    <>
      <PageHead title="Inquiries" text="Requests for a treatment, from the first question to the discharge." />
      <ApiTable<InquirySummary>
        path="/agency/inquiries"
        label="Inquiries"
        search="Patient, reference or treatment"
        filters={[{ name: "status", label: "Status", all: "Every status", options: STATES.map((value) => ({ value, label: inquiryLabel(value) })) }]}
        href={(i) => `/coordinator/inquiries/${i.id}`}
        empty="No inquiry matches"
        columns={[
          { head: "Inquiry", cell: (i) => <Stacked main={i.treatmentName} sub={i.reference} /> },
          { head: "Patient", cell: (i) => <Stacked main={i.patientName} sub={i.countryName} /> },
          { head: "Identity", cell: (i) => <IdentityState status={i.verificationStatus} /> },
          { head: "Hospitals", cell: (i) => i.hospitalCount || "–" },
          { head: "Received", cell: (i) => when.date(i.createdAt), className: "whitespace-nowrap" },
          { head: "Status", cell: (i) => <InquiryState status={i.status} /> },
        ]}
      />
    </>
  );
}

const NEXT: Partial<Record<InquiryStatus, string>> = {
  SUBMITTED: "Check whether the documents are complete. Then suggest hospitals to the patient.",
  DOCUMENTS_REQUIRED: "The patient was asked for more documents.",
  AWAITING_CONSENT: "The patient has to allow the suggested hospitals to see the records.",
  READY_TO_FORWARD: "The patient agreed. Forward the case to the hospitals.",
  WITH_HOSPITAL: "The hospital is reading the case. You can suggest more hospitals for a comparison.",
  CONSULTATION: "The consultation with the doctor is being arranged.",
  QUOTED: "The patient has a quotation. Offer help with the comparison and the journey.",
  ACCEPTED: "The patient chose a hospital. Plan the journey and send the invoice for the agency fee.",
  IN_TREATMENT: "The patient is in the hospital.",
  COMPLETED: "The treatment is finished.",
  CLOSED: "This inquiry was closed.",
  CANCELLED: "The patient ended this inquiry.",
};
const can = (status: InquiryStatus, ...states: InquiryStatus[]) => states.includes(status);

/** What the document checklist says about this inquiry. */
interface Papers {
  list?: InquiryChecklist;
  /** The forms start with values from this list, so they wait for it. */
  loading: boolean;
}

function RequestDocuments({ inquiry, papers }: { inquiry: InquiryDetail; papers: Papers }) {
  const { errors } = useMessages("common");
  return (
    <FormDialog
      trigger={<Button variant="outline" disabled={papers.loading}>Ask for documents</Button>}
      title="Ask for documents"
      text="The patient sees the list and your message, and is informed by email."
      schema={documentsSchema(errors)}
      values={{ missingDocuments: missingLines(papers.list), message: "Please upload these documents, so that a hospital can review your case." }}
      onSubmit={(v) => api.post(`/agency/inquiries/${inquiry.summary.id}/request-documents`, v)}
      submit="Send"
      done="The patient was informed"
    >
      {({ control }) => (
        <>
          <TextareaField control={control} name="missingDocuments" label="Documents" hint="One per line" rows={5} />
          <TextareaField control={control} name="message" label="Message" rows={4} maxLength={1000} />
        </>
      )}
    </FormDialog>
  );
}

function SuggestHospitals({ inquiry }: { inquiry: InquiryDetail }) {
  const { errors, optional } = useMessages("common");
  const { summary: s, cases, preferredHospitalName, preferredCity } = inquiry;
  const known = new Set(cases.map((c) => c.hospitalId));
  const verified = useHospitals(s.treatmentSlug);
  const hospitals = (verified ?? []).filter((h) => !known.has(h.id));
  const first = cases.length === 0;
  return (
    <FormDialog
      wide
      trigger={<Button variant={first ? "default" : "outline"} disabled={!verified}>{first ? "Suggest hospitals" : "Suggest more hospitals"}</Button>}
      title="Suggest hospitals"
      text={`Verified hospitals that offer this treatment. ${preferredHospitalName ? `The patient prefers ${preferredHospitalName}.` : preferredCity ? `The patient prefers ${preferredCity}.` : "The patient has no preference."}`}
      schema={hospitalsSchema(errors)}
      values={{ hospitalIds: hospitals.filter((h) => h.name === preferredHospitalName).map((h) => h.id), message: "" }}
      onSubmit={(v) => api.post(`/agency/inquiries/${s.id}/propose-hospitals`, v)}
      submit="Ask the patient for permission"
      done="The patient was informed"
    >
      {({ control }) =>
        hospitals.length === 0 ? (
          <Empty title="No other verified hospital offers this treatment" />
        ) : (
          <>
            <ChecksField
              control={control}
              name="hospitalIds"
              label="Hospitals"
              options={hospitals.map((h) => ({ value: h.id, label: h.name, hint: `${h.city} · ${languageList(h.languages)}` }))}
            />
            <TextareaField control={control} name="message" label="Why these hospitals?" optional={optional} hint="Mention facts such as distance, languages or dates. Medical advice comes from the doctors only." rows={3} maxLength={1000} />
          </>
        )
      }
    </FormDialog>
  );
}
const languageList = (codes: string[]) => codes.map((l) => languageName(l)).join(", ");

function Actions({ inquiry, papers }: { inquiry: InquiryDetail; papers: Papers }) {
  const { id, status, verificationStatus } = inquiry.summary;
  const path = `/agency/inquiries/${id}`;
  return (
    <>
      {can(status, "READY_TO_FORWARD") && (
        <ActionButton run={() => api.post(`${path}/forward`)} done="The hospitals received the case" disabled={verificationStatus !== "VERIFIED"}>
          Forward the case
        </ActionButton>
      )}
      {can(status, "SUBMITTED", "AWAITING_CONSENT", "READY_TO_FORWARD", "WITH_HOSPITAL", "CONSULTATION", "QUOTED") && <SuggestHospitals inquiry={inquiry} />}
      {can(status, "SUBMITTED", "DOCUMENTS_REQUIRED", "AWAITING_CONSENT", "READY_TO_FORWARD", "WITH_HOSPITAL") && <RequestDocuments inquiry={inquiry} papers={papers} />}
      {can(status, "SUBMITTED", "DOCUMENTS_REQUIRED", "AWAITING_CONSENT", "READY_TO_FORWARD", "WITH_HOSPITAL", "CONSULTATION", "QUOTED") && (
        <ReasonDialog
          trigger={<Button variant="ghost">Close the inquiry</Button>}
          title="Close this inquiry?"
          text="The patient reads your reason. Hospitals lose their access to the records."
          label="Reason"
          submit="Close it"
          danger
          onSubmit={(reason) => api.post(`${path}/close`, { reason })}
          done="The inquiry was closed"
        />
      )}
    </>
  );
}

export function InquiryView({ id }: { id: string }) {
  const when = useWhen();
  const query = useApi<InquiryDetail>(`/agency/inquiries/${id}`);
  const patientId = query.data?.summary.patientId;
  const lists = useApi<InquiryChecklist[]>(patientId ? `/ai/patients/${patientId}/missing-documents` : null);
  const quotations = useApi<PageResponse<QuotationView>>(patientId ? "/agency/quotations" : null, { params: { patientId, size: 50 } });
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(inquiry) => {
        const s = inquiry.summary;
        const list = lists.data?.find((l) => l.inquiryId === id);
        const offers = quotations.data?.items.filter((q) => q.inquiryId === id && q.status !== "DRAFT") ?? [];
        return (
          <>
            <PageHead back={{ href: "/coordinator/inquiries", label: "All inquiries" }} title={s.treatmentName} text={`${s.patientName} · ${s.reference}`}>
              <Button asChild variant="outline">
                <Link href={`/coordinator/patients/${s.patientId}`}>Open the patient</Link>
              </Button>
            </PageHead>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="min-w-0 space-y-6">
                <section className="rounded-xl bg-brand-50 p-5 ring-1 ring-brand-700/15 ring-inset sm:p-6">
                  <InquiryState status={s.status} />
                  <p className="mt-2 max-w-2xl leading-7">{NEXT[s.status]}</p>
                  {s.status === "READY_TO_FORWARD" && s.verificationStatus !== "VERIFIED" && (
                    <p className="mt-1 text-sm font-medium text-amber-700">The identity of the patient has to be confirmed first.</p>
                  )}
                  {inquiry.closedReason && <p className="mt-1 text-sm leading-6 text-slate">Reason: {inquiry.closedReason}</p>}
                  <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
                    <Actions inquiry={inquiry} papers={{ list, loading: lists.isPending }} />
                  </div>
                </section>
                {inquiry.missingDocuments.length > 0 && s.status === "DOCUMENTS_REQUIRED" && (
                  <Notice tone="warn" title="Asked of the patient">
                    <p>{inquiry.missingDocuments.join(", ")}</p>
                    {inquiry.agencyMessage && <p className="mt-1">{inquiry.agencyMessage}</p>}
                  </Notice>
                )}
                {inquiry.cases.length > 0 && (
                  <Section title="Hospitals">
                    <DataTable
                      label="Hospitals"
                      rows={inquiry.cases}
                      columns={[
                        { head: "Hospital", cell: (c) => <Stacked main={<span className="font-semibold text-ink-950">{c.hospitalName}</span>} sub={c.city} /> },
                        { head: "Doctor", cell: (c) => c.doctorName ?? "–" },
                        { head: "Permission", cell: (c) => (c.consentActive ? "Given" : c.status === "PROPOSED" ? "Not yet" : "Ended") },
                        { head: "Forwarded", cell: (c) => (c.forwardedAt ? when.date(c.forwardedAt) : "–") },
                        { head: "Status", cell: (c) => <Stacked main={<Status value={c.status} label={c.status === "FORWARDED" ? "Waiting for an answer" : caseLabel(c.status)} />} sub={c.declineReason} /> },
                      ]}
                    />
                  </Section>
                )}
                {offers.length > 0 && (
                  <Section title="Quotations">
                    <DataTable
                      label="Quotations"
                      rows={offers}
                      href={(q) => `/coordinator/quotations/${q.id}`}
                      columns={[
                        { head: "Quotation", cell: (q) => q.reference, className: "whitespace-nowrap" },
                        { head: "Hospital", cell: (q) => q.hospitalName },
                        { head: "Valid until", cell: (q) => when.date(q.validUntil) },
                        { head: "Status", cell: (q) => <QuotationState q={q} /> },
                        { head: "Total", end: true, cell: (q) => inr(q.totalInr) },
                      ]}
                    />
                  </Section>
                )}
                {inquiry.medicalHistory && (
                  <Panel title="Medical history" text="In the patient's own words. Leave the assessment to the doctors.">
                    <p dir="auto" className="max-w-3xl leading-7 whitespace-pre-line">
                      {inquiry.medicalHistory}
                    </p>
                  </Panel>
                )}
                <Panel title="Documents" text="Chosen by the patient for this inquiry. Hospitals only see accepted ones.">
                  <DocumentList
                    documents={inquiry.documents}
                    reviews
                    extra={(d) => (
                      <>
                        <ReviewButtons document={d} />
                        <ExtractionDialog document={d} />
                      </>
                    )}
                    empty="No documents yet"
                  />
                </Panel>
                {list && (
                  <Panel title="Checklist" text="Papers that hospitals usually ask for with this treatment. The list looks at kinds and dates only.">
                    <Checklist items={list.items} />
                  </Panel>
                )}
              </div>
              <Panel title="Details">
                <Facts
                  items={[
                    ["Patient", s.patientName],
                    ["Country", s.countryName],
                    ["Identity", <IdentityState key="identity" status={s.verificationStatus} />],
                    ["Coordinator", s.coordinatorName ?? "Not assigned"],
                    ["Preferred hospital", inquiry.preferredHospitalName ?? "No preference"],
                    ["Preferred city", inquiry.preferredCity ?? "No preference"],
                    ["Preferred start", inquiry.preferredDate ? when.date(inquiry.preferredDate) : "Not given"],
                    ["Language", languageName(inquiry.preferredLanguage)],
                    ["Received", when.dateTime(s.createdAt)],
                    ["Last change", when.dateTime(s.updatedAt)],
                  ]}
                />
              </Panel>
            </div>
          </>
        );
      }}
    </Loaded>
  );
}
