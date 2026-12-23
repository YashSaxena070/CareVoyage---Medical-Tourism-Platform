"use client";

import { useRouter } from "next/navigation";
import { useWatch, type Control, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { ActionForm } from "@/components/form/action-form";
import { ChecksField } from "@/components/form/choices";
import { ComboboxField, SelectField, TextField, TextareaField } from "@/components/form/fields";
import { UploadForm } from "@/components/workspace/documents";
import { Notice, PageHead, Panel } from "@/components/workspace/page";
import { useAccount } from "@/components/workspace/session";
import { Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useLocale, useMessages } from "@/i18n/client";
import { specialtyName } from "@/i18n/names";
import { api } from "@/lib/api";
import { CONSULTATION_LANGUAGES, languageOptions } from "@/lib/labels";
import { dayIn } from "@/lib/time";
import type { DocumentView, HospitalCard, InquiryDetail, PageResponse, PatientProfileView, TreatmentCard } from "@/types/api";
import { inquirySchema } from "@/validations/patient";
import { MEDICAL_TYPES } from "./documents";
import { useTreatmentName } from "./shared";

type Input = z.input<ReturnType<typeof inquirySchema>>;
type Form = UseFormReturn<Input, unknown, z.output<ReturnType<typeof inquirySchema>>>;

function Wishes({ form }: { form: Form }) {
  const t = useMessages("patient");
  const common = useMessages("common");
  const locale = useLocale();
  const { timeZone } = useWhen();
  const treatment = useWatch({ control: form.control as Control<Input>, name: "treatmentSlug" });
  const hospitals = useApi<PageResponse<HospitalCard>>("/public/hospitals", { params: { treatment, size: 60 } });
  const cities = useApi<string[]>("/public/hospital-cities");
  return (
    <Panel title={t.newInquiry.wishesTitle}>
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          control={form.control}
          name="preferredHospitalSlug"
          label={t.inquiries.hospital}
          optional={common.optional}
          placeholder={t.inquiries.open}
          options={hospitals.data?.items.map((h) => ({ value: h.slug, label: `${h.name}, ${h.city}` })) ?? []}
        />
        <SelectField control={form.control} name="preferredCity" label={t.inquiries.city} optional={common.optional} placeholder={t.inquiries.open} options={cities.data?.map((c) => ({ value: c, label: c })) ?? []} />
        <TextField control={form.control} name="preferredDate" type="date" min={dayIn(timeZone)} label={t.inquiries.date} optional={common.optional} />
        <SelectField control={form.control} name="preferredLanguage" label={t.inquiries.language} options={languageOptions(CONSULTATION_LANGUAGES, locale)} />
      </div>
    </Panel>
  );
}

function Attachments({ form }: { form: Form }) {
  const t = useMessages("patient").newInquiry;
  const labels = useMessages("workspace").documents;
  const query = useApi<DocumentView[]>("/patient/documents", { params: { category: "MEDICAL" } });
  return (
    <Panel title={t.documentsTitle} text={t.documentsText}>
      {query.data?.length ? (
        <ChecksField control={form.control} name="documentIds" label={t.documentsTitle} options={query.data.map((d) => ({ value: d.id, label: d.filename, hint: labels[d.type] }))} />
      ) : (
        <p className="text-sm text-slate">{t.documentsNone}</p>
      )}
      <div className="mt-6 border-t border-line pt-6">
        <UploadForm path="/patient/documents" types={MEDICAL_TYPES} withDate onUploaded={(d) => form.setValue("documentIds", [...form.getValues("documentIds"), d.id])} />
      </div>
    </Panel>
  );
}

export function NewInquiry({ treatment, hospital }: { treatment?: string; hospital?: string }) {
  const texts = useMessages("patient");
  const t = texts.newInquiry;
  const common = useMessages("common");
  const catalogue = useMessages("catalogue");
  const router = useRouter();
  const account = useAccount();
  const name = useTreatmentName();
  const treatments = useApi<PageResponse<TreatmentCard>>("/public/treatments", { params: { size: 100 } });
  const profile = useApi<PatientProfileView>("/patient/profile");
  const language = CONSULTATION_LANGUAGES.includes(account.preferredLanguage) ? account.preferredLanguage : "en";
  return (
    <>
      <PageHead back={{ href: "/patient/inquiries", label: texts.inquiries.back }} title={t.title} text={t.text} />
      <Loaded query={treatments}>
        {(page) => (
          <ActionForm
            schema={inquirySchema(common.errors)}
            values={{ treatmentSlug: page.items.some((x) => x.slug === treatment) ? treatment! : "", medicalHistory: "", preferredHospitalSlug: hospital ?? "", preferredCity: "", preferredDate: "", preferredLanguage: language, documentIds: [] as string[] }}
            onSubmit={(v) =>
              api.post<InquiryDetail>("/patient/inquiries", { ...v, preferredHospitalSlug: v.preferredHospitalSlug || null, preferredCity: v.preferredCity || null, preferredDate: v.preferredDate || null })
            }
            submit={t.submit}
            done={t.done}
            onDone={(inquiry) => router.push(`/patient/inquiries/${inquiry.summary.id}`)}
            className="max-w-4xl space-y-6"
          >
            {(form) => (
              <>
                {profile.data && profile.data.verificationStatus !== "VERIFIED" && <Notice>{t.verifyLater}</Notice>}
                <Panel title={t.treatmentTitle}>
                  <ComboboxField
                    control={form.control}
                    name="treatmentSlug"
                    label={t.treatment}
                    placeholder={t.choose}
                    search={t.search}
                    empty={t.empty}
                    options={page.items.map((x) => ({ value: x.slug, label: name(x.slug, x.name), hint: specialtyName(catalogue, x.specialtySlug, x.specialtyName), keywords: [x.name] }))}
                  />
                </Panel>
                <Panel title={t.healthTitle}>
                  <TextareaField control={form.control} name="medicalHistory" label={t.history} hint={t.historyHint} rows={8} dir="auto" maxLength={8000} />
                </Panel>
                <Wishes form={form} />
                <Attachments form={form} />
                <p className="text-sm text-slate">{common.footer.emergency}</p>
              </>
            )}
          </ActionForm>
        )}
      </Loaded>
    </>
  );
}
