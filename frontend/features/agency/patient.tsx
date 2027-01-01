"use client";

import Link from "next/link";
import { FormDialog } from "@/components/form/action-form";
import { SelectField, TextareaField, TextField } from "@/components/form/fields";
import { Facts } from "@/components/site/section";
import { Button } from "@/components/ui/button";
import { DataTable, Stacked } from "@/components/workspace/data-table";
import { DocumentList, UploadForm } from "@/components/workspace/documents";
import { Notice, PageHead, Panel, Section } from "@/components/workspace/page";
import { useAccount } from "@/components/workspace/session";
import { Empty, Loaded, PageSkeleton } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { TabLinks, useTab, type TabLink } from "@/components/workspace/tab-links";
import { FollowUpCard, FollowUpDialog } from "@/features/care/follow-ups";
import { QuotationState } from "@/features/care/quotations";
import { useApi } from "@/hooks/use-api";
import { useNow } from "@/hooks/use-now";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { date, inr, languageName, number, time, zoneName } from "@/lib/format";
import { staffLabel, staffOptions } from "@/lib/labels";
import type {
  AgencyPatientDetail,
  AuditEntry,
  CommunicationEntry,
  ConsultationView,
  CoordinatorView,
  DocumentView,
  FollowUpView,
  InquiryChecklist,
  InquirySummary,
  InvoiceView,
  NoteView,
  PageResponse,
  PaymentView,
  QuotationView,
  RefundView,
  TaskView,
  VerificationRow,
} from "@/types/api";
import { assignSchema, contactSchema, noteSchema } from "@/validations/agency";
import { Checklist } from "./checklist";
import { ConsultationState } from "./consultations";
import { ExtractionDialog } from "./extraction";
import { InquiryState } from "./inquiries";
import { useInvoiceColumns, usePaymentColumns, useRefundColumns } from "./invoices";
import { JourneyHistory, JourneyPanel } from "./journey";
import { PatientConversation } from "./messages";
import { IdentityState, ReviewButtons, STAGES } from "./shared";
import { TaskDialog, TaskItem } from "./tasks";
import { TravelPlan } from "./travel";

const phoneLink = (phone: string) => (
  <a href={`tel:${phone.replace(/[^+\d]/g, "")}`} className="font-medium text-brand-700 hover:underline">
    {phone}
  </a>
);

function AssignDialog({ patientId, current }: { patientId: string; current: string | null }) {
  const { errors } = useMessages("common");
  const { data } = useApi<CoordinatorView[]>("/admin/coordinators");
  return (
    <FormDialog
      trigger={<Button variant="outline">{current ? "Change the coordinator" : "Assign a coordinator"}</Button>}
      title={current ? "Change the coordinator" : "Assign a coordinator"}
      text={current ? `${current} loses access to this patient. The patient is told who takes over.` : "The coordinator and the patient are informed."}
      schema={assignSchema(errors)}
      values={{ coordinatorId: "", reason: "" }}
      onSubmit={(v) => api.post(`/admin/patients/${patientId}/assign`, v)}
      submit="Assign"
      done="The coordinator was assigned"
    >
      {({ control }) => (
        <>
          <SelectField
            control={control}
            name="coordinatorId"
            label="Coordinator"
            placeholder="Choose a person"
            options={(data ?? [])
              .filter((c) => c.active && c.fullName !== current)
              .map((c) => ({ value: c.id, label: `${c.fullName}, ${c.activePatients} of ${c.maxActivePatients} patients${c.available ? "" : ", not available"}` }))}
          />
          <TextField control={control} name="reason" label="Reason" hint="It is kept in the audit trail." maxLength={400} />
        </>
      )}
    </FormDialog>
  );
}

/** Leads from the stage of the patient to the page where the agency acts on it. */
function NextStep({ patient: { profile: p, summary, journey } }: { patient: AgencyPatientDetail }) {
  const { currentStage: stage, status } = journey.journey;
  const open = p.verificationStatus === "PENDING" || p.verificationStatus === "UNDER_REVIEW";
  const checks = useApi<PageResponse<VerificationRow>>(open ? "/agency/verifications" : null, { params: { q: p.patientNumber, size: 1 } });
  const check = checks.data?.items[0];
  return (
    <section className="rounded-xl bg-brand-50 p-5 ring-1 ring-brand-700/15 ring-inset sm:p-6">
      <Status value={stage} tone="active" label={STAGES[stage].title} />
      <p className="mt-2 max-w-2xl leading-7">
        {status === "ON_HOLD" ? "The journey is on hold. Continue it as soon as the reason is settled." : status === "CANCELLED" ? "The journey was cancelled." : STAGES[stage].text}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {check && (
          <Button asChild>
            <Link href={`/coordinator/verifications/${check.id}`}>Check the identity</Link>
          </Button>
        )}
        {summary.documentsToReview > 0 && (
          <Button asChild variant={check ? "outline" : "default"}>
            <Link href={`/coordinator/patients/${p.id}?tab=documents`}>Check the documents ({number(summary.documentsToReview)})</Link>
          </Button>
        )}
        <TaskDialog patient={{ id: p.id, name: p.fullName }} call trigger={<Button variant="outline">Plan a call</Button>} />
        <Button asChild variant="outline">
          <Link href={`/coordinator/patients/${p.id}?tab=messages`}>Write a message</Link>
        </Button>
      </div>
    </section>
  );
}

function Notes({ patientId }: { patientId: string }) {
  const { errors } = useMessages("common");
  const when = useWhen();
  const path = `/agency/patients/${patientId}/notes`;
  const query = useApi<NoteView[]>(path);
  return (
    <Panel
      title="Internal notes"
      text="Only the agency reads them. Leave medical findings out."
      action={
        <FormDialog
          trigger={<Button variant="outline">Add a note</Button>}
          title="New note"
          text="Only the agency reads it. Leave medical findings out."
          schema={noteSchema(errors)}
          values={{ body: "" }}
          onSubmit={(v) => api.post<NoteView>(path, v)}
          submit="Save"
          done="The note was saved"
        >
          {({ control }) => <TextareaField control={control} name="body" label="Note" rows={5} maxLength={4000} />}
        </FormDialog>
      }
    >
      <Loaded query={query}>
        {(notes) =>
          notes.length === 0 ? (
            <p className="text-slate">No notes yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {notes.map((n) => (
                <li key={n.id} className="py-3.5 first:pt-0 last:pb-0">
                  <p dir="auto" className="max-w-3xl leading-7 whitespace-pre-line">
                    {n.body}
                  </p>
                  <p className="mt-1 text-sm text-slate">
                    {n.authorName}, {when.dateTime(n.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </Panel>
  );
}

function Overview({ patient }: { patient: AgencyPatientDetail }) {
  const { profile: p, summary, accountActive } = patient;
  const now = useNow();
  const tasks = useApi<PageResponse<TaskView>>("/agency/tasks", { params: { patientId: p.id, open: true, size: 50 } });
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-6">
        {!accountActive && (
          <Notice tone="bad" title="This account is not active">
            The person cannot sign in at the moment.
          </Notice>
        )}
        <NextStep patient={patient} />
        <Panel title="Open tasks" action={<TaskDialog patient={{ id: p.id, name: p.fullName }} trigger={<Button variant="outline">New task</Button>} />}>
          <Loaded query={tasks}>
            {({ items }) =>
              items.length === 0 ? (
                <p className="text-slate">Nothing to do.</p>
              ) : (
                <ul className="-my-4 divide-y divide-line">
                  {items.map((t) => (
                    <TaskItem key={t.id} task={t} showPatient={false} />
                  ))}
                </ul>
              )
            }
          </Loaded>
        </Panel>
        <Notes patientId={p.id} />
      </div>
      <div className="space-y-6">
        <Panel title="Contact">
          <Facts
            items={[
              ["Phone", phoneLink(p.phone)],
              ["Email", <a key="email" href={`mailto:${p.email}`} className="font-medium break-all text-brand-700 hover:underline">{p.email}</a>],
              ["Local time", now > 0 ? `${time(new Date(now).toISOString(), "en", p.timeZone)}, ${zoneName(p.timeZone)}` : zoneName(p.timeZone)],
              ["Language", languageName(p.preferredLanguage)],
              ["WhatsApp", p.whatsappOptIn ? "Allowed" : "Not allowed"],
              ["Lives in", [p.city, p.countryName].filter(Boolean).join(", ")],
              ["Date of birth", date(p.dateOfBirth)],
              ["Identity", <IdentityState key="identity" status={p.verificationStatus} />],
              ["Coordinator", summary.coordinatorName ?? "Not assigned"],
            ]}
          />
        </Panel>
        <Panel title="Emergency contact">
          <Facts items={[["Name", p.emergencyContactName], ["Relation", p.emergencyContactRelation], ["Phone", phoneLink(p.emergencyContactPhone)]]} />
        </Panel>
        <JourneyPanel patientId={p.id} detail={patient.journey} />
      </div>
    </div>
  );
}

function Care({ id }: { id: string }) {
  const when = useWhen();
  const inquiries = useApi<PageResponse<InquirySummary>>("/agency/inquiries", { params: { patientId: id, size: 50 } });
  const consultations = useApi<ConsultationView[]>(`/agency/patients/${id}/consultations`);
  const quotations = useApi<PageResponse<QuotationView>>("/agency/quotations", { params: { patientId: id, size: 50 } });
  const followUps = useApi<FollowUpView[]>(`/agency/patients/${id}/follow-ups`);
  return (
    <div className="space-y-10">
      <Section title="Inquiries">
        <Loaded query={inquiries}>
          {({ items }) => (
            <DataTable
              label="Inquiries"
              rows={items}
              href={(i) => `/coordinator/inquiries/${i.id}`}
              empty="No inquiry yet"
              columns={[
                { head: "Inquiry", cell: (i) => <Stacked main={i.treatmentName} sub={i.reference} /> },
                { head: "Hospitals", cell: (i) => i.hospitalCount || "–" },
                { head: "Received", cell: (i) => when.date(i.createdAt) },
                { head: "Status", cell: (i) => <InquiryState status={i.status} /> },
              ]}
            />
          )}
        </Loaded>
      </Section>
      <Section title="Consultations">
        <Loaded query={consultations}>
          {(items) => (
            <DataTable
              label="Consultations"
              rows={items}
              empty="No consultation yet"
              columns={[
                { head: "Doctor", cell: (c) => <Stacked main={<span className="font-semibold text-ink-950">{c.doctorName}</span>} sub={c.hospitalName} /> },
                { head: "Treatment", cell: (c) => c.treatmentName },
                { head: "Time", cell: (c) => (c.scheduledStart ? when.dateTime(c.scheduledStart) : `${c.offeredSlots.length} times offered`) },
                { head: "Language", cell: (c) => <Stacked main={languageName(c.language)} sub={c.interpreterRequired && "Interpreter needed"} /> },
                { head: "Status", cell: (c) => <ConsultationState c={c} /> },
              ]}
            />
          )}
        </Loaded>
      </Section>
      <Section title="Quotations">
        <Loaded query={quotations}>
          {({ items }) => (
            <DataTable
              label="Quotations"
              rows={items.filter((q) => q.status !== "DRAFT")}
              href={(q) => `/coordinator/quotations/${q.id}`}
              empty="No quotation yet"
              columns={[
                { head: "Quotation", cell: (q) => <Stacked main={<span className="whitespace-nowrap">{q.reference}</span>} sub={q.treatmentName} /> },
                { head: "Hospital", cell: (q) => q.hospitalName },
                { head: "Valid until", cell: (q) => when.date(q.validUntil) },
                { head: "Status", cell: (q) => <QuotationState q={q} /> },
                { head: "Total", end: true, cell: (q) => inr(q.totalInr) },
              ]}
            />
          )}
        </Loaded>
      </Section>
      <Section title="Follow-ups" action={<FollowUpDialog path={`/agency/patients/${id}/follow-ups`} />}>
        <Loaded query={followUps}>
          {(items) =>
            items.length === 0 ? (
              <Empty title="No follow-up yet" />
            ) : (
              <div className="space-y-5">
                {items.map((f) => (
                  <FollowUpCard key={f.id} f={f} area="agency" showPatient={false} />
                ))}
              </div>
            )
          }
        </Loaded>
      </Section>
    </div>
  );
}

function Documents({ id, aiConsent }: { id: string; aiConsent: boolean }) {
  const path = `/agency/patients/${id}/documents`;
  const documents = useApi<DocumentView[]>(path);
  const lists = useApi<InquiryChecklist[]>(`/ai/patients/${id}/missing-documents`);
  const readable = (d: DocumentView) => aiConsent && (d.category === "MEDICAL" || d.category === "DISCHARGE");
  return (
    <div className="space-y-6">
      {!aiConsent && <Notice title="The patient has not allowed AI help with documents">Documents can be opened, but the reading aid stays off. Patients change this in their privacy settings.</Notice>}
      <Panel title="Documents" text="Check whether each file is readable, complete and of this patient. Hospitals only see accepted ones. Every time a file is opened, this is recorded.">
        <Loaded query={documents}>
          {(list) => (
            <DocumentList
              documents={list}
              reviews
              extra={(d) => (
                <>
                  <ReviewButtons document={d} />
                  {readable(d) && <ExtractionDialog document={d} />}
                </>
              )}
              empty="No documents yet"
            />
          )}
        </Loaded>
      </Panel>
      {lists.data?.map((l) => (
        <Panel key={l.inquiryId} title={`Checklist for ${l.treatment}`} text={`${l.reference}. The list looks at kinds and dates only.`}>
          <Checklist items={l.items} />
        </Panel>
      ))}
      <Panel title="Add a paper of the agency" text="For tickets, visa letters and receipts. Medical papers come from the patient or the hospital.">
        <UploadForm path={path} types={["TRAVEL_DOCUMENT", "VISA_DOCUMENT", "PAYMENT_RECEIPT"]} />
      </Panel>
    </div>
  );
}

function Payments({ id }: { id: string }) {
  const params = { patientId: id, size: 50 };
  const invoices = useApi<PageResponse<InvoiceView>>("/agency/invoices", { params });
  const payments = useApi<PageResponse<PaymentView>>("/agency/payments", { params });
  const refunds = useApi<PageResponse<RefundView>>("/agency/refunds", { params });
  const columns = { invoices: useInvoiceColumns(false), payments: usePaymentColumns(false), refunds: useRefundColumns(false) };
  return (
    <div className="space-y-10">
      <Section
        title="Invoices"
        action={
          <Button asChild variant="outline">
            <Link href={`/coordinator/invoices/new?patient=${id}`}>New invoice</Link>
          </Button>
        }
      >
        <Loaded query={invoices}>{({ items }) => <DataTable label="Invoices" rows={items} href={(i) => `/coordinator/invoices/${i.id}`} empty="No invoice yet" columns={columns.invoices} />}</Loaded>
      </Section>
      <Section title="Payments">
        <Loaded query={payments}>{({ items }) => <DataTable label="Payments" rows={items} empty="No payment yet" columns={columns.payments} />}</Loaded>
      </Section>
      {!!refunds.data?.items.length && (
        <Section title="Refunds">
          <DataTable label="Refunds" rows={refunds.data.items} columns={columns.refunds} />
        </Section>
      )}
    </div>
  );
}

function ContactDialog({ patientId }: { patientId: string }) {
  const { errors, optional } = useMessages("common");
  const when = useWhen();
  return (
    <FormDialog
      wide
      trigger={<Button variant="outline">Note a contact</Button>}
      title="Note a contact"
      text="For calls and messages outside the platform. Leave medical findings out."
      schema={contactSchema(errors, when.timeZone)}
      values={{ channel: "PHONE", fromPatient: "false", contactedAt: "", summary: "" }}
      onSubmit={(v) => api.post<CommunicationEntry[]>(`/agency/patients/${patientId}/communications`, v)}
      submit="Save"
      done="The contact was noted"
    >
      {({ control }) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField control={control} name="channel" label="Way" options={staffOptions(["PHONE", "VIDEO", "WHATSAPP", "EMAIL", "IN_PERSON"])} />
          <SelectField control={control} name="fromPatient" label="Who got in touch?" options={[{ value: "false", label: "The agency" }, { value: "true", label: "The patient" }]} />
          <TextField control={control} name="contactedAt" type="datetime-local" label={`When (${when.zone()})`} optional={optional} hint="Without an entry, the present time is used." />
          <TextareaField control={control} name="summary" label="What was agreed?" className="sm:col-span-2" rows={4} maxLength={2000} />
        </div>
      )}
    </FormDialog>
  );
}

function History({ patient }: { patient: AgencyPatientDetail }) {
  const id = patient.profile.id;
  const when = useWhen();
  const contacts = useApi<CommunicationEntry[]>(`/agency/patients/${id}/communications`);
  const activity = useApi<PageResponse<AuditEntry>>(`/agency/patients/${id}/activity`, { params: { size: 50 } });
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Panel title="Contact with the patient" text="Messages, emails and calls, newest first" action={<ContactDialog patientId={id} />}>
        <Loaded query={contacts}>
          {(entries) =>
            entries.length === 0 ? (
              <p className="text-slate">No contact yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {entries.map((e, i) => (
                  <li key={i} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-sm font-medium text-ink-950">{e.title}</p>
                    <p className="text-sm leading-6 text-slate">{[staffLabel(e.kind), e.status && staffLabel(e.status), when.dateTime(e.at), e.detail].filter(Boolean).join(" · ")}</p>
                  </li>
                ))}
              </ul>
            )
          }
        </Loaded>
      </Panel>
      <div className="space-y-6">
        <JourneyHistory history={patient.journey.history} />
        <Panel title="Coordinators">
          {patient.assignments.length === 0 ? (
            <p className="text-slate">Nobody was assigned yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {patient.assignments.map((a) => (
                <li key={a.assignedAt} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm font-medium text-ink-950">{a.coordinatorName}</p>
                  <p className="text-sm leading-6 text-slate">
                    {[a.method === "AUTO" ? "Chosen automatically" : "Chosen by an administrator", `since ${when.date(a.assignedAt)}`, a.endedAt && `until ${when.date(a.endedAt)}`, a.reason].filter(Boolean).join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Audit trail" text="Who did what with this record">
          <Loaded query={activity}>
            {({ items }) => (
              <ul className="divide-y divide-line">
                {items.map((a) => (
                  <li key={a.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-sm font-medium break-words text-ink-950">{staffLabel(a.action)}</p>
                    <p className="text-sm leading-6 break-words text-slate">{[a.summary, a.actorName, when.dateTime(a.createdAt)].filter(Boolean).join(" · ")}</p>
                  </li>
                ))}
              </ul>
            )}
          </Loaded>
        </Panel>
      </div>
    </div>
  );
}

export function PatientView({ id }: { id: string }) {
  const { permissions } = useAccount();
  const query = useApi<AgencyPatientDetail>(`/agency/patients/${id}`);
  const tabs: TabLink[] = [
    { key: "", label: "Overview" },
    { key: "care", label: "Treatment" },
    { key: "documents", label: "Documents" },
    { key: "messages", label: "Messages", count: query.data?.summary.unreadMessages },
    { key: "travel", label: "Travel" },
    { key: "payments", label: "Payments" },
    { key: "history", label: "History" },
  ];
  const tab = useTab(tabs);
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(patient) => (
        <>
          <PageHead
            back={{ href: "/coordinator/patients", label: "All patients" }}
            title={patient.profile.fullName}
            text={[patient.profile.patientNumber, patient.profile.countryName, patient.summary.coordinatorName ? `Coordinator ${patient.summary.coordinatorName}` : "No coordinator yet"].join(" · ")}
          >
            {permissions.includes("patient.assign") && <AssignDialog patientId={id} current={patient.summary.coordinatorName} />}
          </PageHead>
          <TabLinks label="Parts of the record" tabs={tabs} current={tab} />
          {tab === "" && <Overview patient={patient} />}
          {tab === "care" && <Care id={id} />}
          {tab === "documents" && <Documents id={id} aiConsent={patient.aiConsent} />}
          {tab === "messages" && (
            <Panel title="Messages" text="The patient is informed by email.">
              <PatientConversation patientId={id} />
            </Panel>
          )}
          {tab === "travel" && <TravelPlan patientId={id} />}
          {tab === "payments" && <Payments id={id} />}
          {tab === "history" && <History patient={patient} />}
        </>
      )}
    </Loaded>
  );
}
