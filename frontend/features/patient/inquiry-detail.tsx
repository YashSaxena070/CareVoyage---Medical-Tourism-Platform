"use client";

import Link from "next/link";
import { ActionForm, ReasonDialog } from "@/components/form/action-form";
import { ChecksField } from "@/components/form/choices";
import { Facts } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { Button } from "@/components/ui/button";
import { DocumentList, UploadForm } from "@/components/workspace/documents";
import { Notice, PageHead, Panel } from "@/components/workspace/page";
import { Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useLocale, useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { api } from "@/lib/api";
import { languageName } from "@/lib/format";
import type { DocumentView, InquiryCaseView, InquiryDetail as Detail, InquiryStatus } from "@/types/api";
import { chosenDocuments, chosenHospitals } from "@/validations/patient";
import { MEDICAL_TYPES, ReplaceDocument } from "./documents";
import { MissingDocuments, PatientStatus, useTreatmentName } from "./shared";

const ENDED: InquiryStatus[] = ["COMPLETED", "CLOSED", "CANCELLED"];

/** Nothing is ticked in advance. The patient names every hospital that may read the case. */
function ConsentForm({ inquiry }: { inquiry: Detail }) {
  const t = useMessages("patient").inquiries;
  const proposed = inquiry.cases.filter((c) => c.status === "PROPOSED");
  return (
    <Panel title={t.consent} text={t.consentText} className="border-brand-600">
      <ActionForm
        schema={chosenHospitals(t.consentNone)}
        values={{ hospitalIds: [] as string[] }}
        onSubmit={(v) => api.post(`/patient/inquiries/${inquiry.summary.id}/consent`, v)}
        submit={t.consentSubmit}
        done={t.consentDone}
      >
        {(form) => (
          <>
            <ChecksField
              control={form.control}
              name="hospitalIds"
              label={t.hospitals}
              className="sm:grid-cols-1"
              options={proposed.map((c) => ({
                value: c.hospitalId,
                label: `${c.hospitalName}, ${c.city}`,
                hint: (
                  <SiteLink href={`/hospitals/${c.hospitalSlug}`} target="_blank" className="font-medium text-brand-700 underline underline-offset-4">
                    {t.profile}
                  </SiteLink>
                ),
              }))}
            />
            <p className="rounded-lg bg-mist px-5 py-4 text-sm leading-6">{t.consentStatement}</p>
          </>
        )}
      </ActionForm>
    </Panel>
  );
}

function CaseRow({ c }: { c: InquiryCaseView }) {
  const t = useMessages("patient").inquiries;
  const link =
    c.status === "CONSULTATION_PROPOSED" || c.status === "CONSULTATION_SCHEDULED" || c.status === "CONSULTED"
      ? { href: "/patient/consultations", label: t.toConsultations }
      : c.status === "QUOTED" || c.status === "SELECTED"
        ? { href: "/patient/quotations", label: t.toQuotations }
        : null;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
      <div className="min-w-0">
        <SiteLink href={`/hospitals/${c.hospitalSlug}`} target="_blank" className="font-medium text-ink-950 hover:text-brand-700">
          {c.hospitalName}, {c.city}
        </SiteLink>
        <PatientStatus kind="case" value={c.status} className="mt-1 flex" />
        {c.doctorName && <p className="mt-1 text-sm text-slate">{fill(t.withDoctor, { name: c.doctorName })}</p>}
        {c.declineReason && (
          <p className="mt-1 text-sm text-slate">
            {t.answer} <span lang="en">{c.declineReason}</span>
          </p>
        )}
      </div>
      {link && (
        <Button asChild variant="outline" size="sm">
          <Link href={link.href}>{link.label}</Link>
        </Button>
      )}
    </li>
  );
}

function AttachDocuments({ inquiry }: { inquiry: Detail }) {
  const t = useMessages("patient").inquiries;
  const common = useMessages("common");
  const labels = useMessages("workspace").documents;
  const query = useApi<DocumentView[]>("/patient/documents", { params: { category: "MEDICAL" } });
  const attached = new Set(inquiry.documents.map((d) => d.id));
  const others = query.data?.filter((d) => !attached.has(d.id)) ?? [];
  const attach = (documentIds: string[]) => api.post(`/patient/inquiries/${inquiry.summary.id}/documents`, { documentIds });
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel title={t.attach} text={others.length ? t.attachText : t.attachNone}>
        {others.length > 0 && (
          <ActionForm key={others.length} schema={chosenDocuments(common.errors.required)} values={{ documentIds: [] as string[] }} onSubmit={(v) => attach(v.documentIds)} submit={t.attach} done={t.attachDone}>
            {(form) => <ChecksField control={form.control} name="documentIds" label={t.documents} className="sm:grid-cols-1" options={others.map((d) => ({ value: d.id, label: d.filename, hint: labels[d.type] }))} />}
          </ActionForm>
        )}
      </Panel>
      <Panel title={t.upload} text={t.uploadText}>
        <UploadForm path="/patient/documents" types={MEDICAL_TYPES} withDate onUploaded={(d) => attach([d.id])} />
      </Panel>
    </div>
  );
}

export function InquiryDetail({ id }: { id: string }) {
  const t = useMessages("patient").inquiries;
  const common = useMessages("common");
  const locale = useLocale();
  const when = useWhen();
  const treatment = useTreatmentName();
  const query = useApi<Detail>(`/patient/inquiries/${id}`);
  return (
    <Loaded query={query}>
      {(inquiry) => {
        const { summary } = inquiry;
        const ended = ENDED.includes(summary.status);
        return (
          <>
            <PageHead
              back={{ href: "/patient/inquiries", label: t.back }}
              title={treatment(summary.treatmentSlug, summary.treatmentName)}
              text={
                <>
                  <span dir="ltr">{summary.reference}</span> · {fill(t.sent, { date: when.date(summary.createdAt) })}
                </>
              }
            >
              {!ended && summary.status !== "IN_TREATMENT" && (
                <ReasonDialog
                  trigger={<Button variant="ghost">{t.cancel}</Button>}
                  title={t.cancelTitle}
                  text={t.cancelText}
                  label={t.cancelReason}
                  submit={t.cancel}
                  danger
                  onSubmit={(reason) => api.post(`/patient/inquiries/${id}/cancel`, { reason })}
                  done={t.cancelDone}
                />
              )}
            </PageHead>
            <div className="space-y-6">
              <Panel>
                <PatientStatus kind="inquiry" value={summary.status} className="text-base font-semibold" />
                <p className="mt-2 max-w-2xl leading-7 text-slate">{t.next[summary.status]}</p>
                {inquiry.closedReason && (
                  <p dir="auto" className="mt-2 max-w-2xl leading-7">
                    {inquiry.closedReason}
                  </p>
                )}
                {(inquiry.missingDocuments.length > 0 || inquiry.agencyMessage) && !ended && (
                  <Notice tone="warn" title={inquiry.missingDocuments.length > 0 ? t.missing : undefined} className="mt-5">
                    {inquiry.agencyMessage && (
                      <p dir="auto" className="whitespace-pre-line">
                        {inquiry.agencyMessage}
                      </p>
                    )}
                    <MissingDocuments items={inquiry.missingDocuments} />
                  </Notice>
                )}
              </Panel>
              {!ended && inquiry.cases.some((c) => c.status === "PROPOSED") && <ConsentForm inquiry={inquiry} />}
              <Panel title={t.hospitals}>
                {inquiry.cases.length === 0 ? (
                  <p className="text-slate">{t.hospitalsNone}</p>
                ) : (
                  <ul className="-my-4 divide-y divide-line">
                    {inquiry.cases.map((c) => (
                      <CaseRow key={c.id} c={c} />
                    ))}
                  </ul>
                )}
              </Panel>
              <Panel title={t.documents} text={t.documentsText}>
                <DocumentList documents={inquiry.documents} reviews extra={(d) => <ReplaceDocument document={d} />} empty={t.documentsNone} />
              </Panel>
              {/* Papers from the time after the treatment still belong to it */}
              {(!ended || summary.status === "COMPLETED") && <AttachDocuments inquiry={inquiry} />}
              <Panel title={t.about}>
                <Facts
                  items={[
                    [t.hospital, inquiry.preferredHospitalName ?? t.open],
                    [t.city, inquiry.preferredCity ?? t.open],
                    [t.date, inquiry.preferredDate ? when.date(inquiry.preferredDate) : t.open],
                    [t.language, languageName(inquiry.preferredLanguage, locale)],
                  ]}
                />
                {inquiry.medicalHistory && (
                  <>
                    <h3 className="mt-6 mb-1.5 text-sm text-slate">{t.history}</h3>
                    <p dir="auto" className="max-w-3xl leading-7 break-words whitespace-pre-line">
                      {inquiry.medicalHistory}
                    </p>
                  </>
                )}
              </Panel>
              <p className="text-sm text-slate">{common.footer.emergency}</p>
            </div>
          </>
        );
      }}
    </Loaded>
  );
}
