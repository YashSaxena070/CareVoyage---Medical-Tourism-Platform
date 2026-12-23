"use client";

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFieldArray, type Control } from "react-hook-form";
import { ActionForm } from "@/components/form/action-form";
import { CheckboxField, SelectField, TextareaField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { ApiTable, Stacked } from "@/components/workspace/data-table";
import { FormGroup, PageHead, Panel } from "@/components/workspace/page";
import { Loaded, PageSkeleton } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { useSpecialtyOptions } from "@/features/profiles/shared";
import { useApi } from "@/hooks/use-api";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { inr, number } from "@/lib/format";
import type { TreatmentCard, TreatmentDetail } from "@/types/api";
import { treatmentSchema } from "@/validations/admin";

export function AdminTreatments() {
  const specialties = useSpecialtyOptions();
  return (
    <>
      <PageHead title="Treatments" text="The catalogue of the website. The price in India comes from the price benchmarks. Without it the website cannot compare.">
        <Button asChild>
          <Link href="/admin/treatments/new">Add a treatment</Link>
        </Button>
      </PageHead>
      <ApiTable<TreatmentCard>
        path="/admin/treatments"
        label="Treatments"
        search="Name"
        filters={[{ name: "specialty", label: "Specialty", all: "Every specialty", options: specialties }]}
        href={(t) => `/admin/treatments/${t.slug}`}
        empty="No treatment matches"
        columns={[
          { head: "Treatment", cell: (t) => t.name },
          { head: "Specialty", cell: (t) => t.specialtyName },
          { head: "Status", cell: (t) => <Stacked main={<Status value={t.published ? "PUBLISHED" : "DRAFT"} />} sub={t.popular && "On the first page"} /> },
          { head: "Hospitals", end: true, cell: (t) => number(t.hospitalCount) },
          { head: "Price in India", end: true, cell: (t) => (t.indiaMinInr === null || t.indiaMaxInr === null ? "–" : `${inr(t.indiaMinInr)} – ${inr(t.indiaMaxInr)}`) },
        ]}
      />
    </>
  );
}

interface Values {
  specialtySlug: string;
  name: string;
  summary: string;
  description: string;
  steps: { title: string; detail: string }[];
  procedureDuration: string;
  hospitalStayMinDays: string;
  hospitalStayMaxDays: string;
  indiaStayMinDays: string;
  indiaStayMaxDays: string;
  included: string;
  excluded: string;
  additionalExpenses: string;
  medicalDisclaimer: string;
  popular: boolean;
  published: boolean;
}

const DISCLAIMER = "This page is general information. A licensed doctor decides after a consultation whether the treatment is suitable for you.";
const EMPTY_STEP = { title: "", detail: "" };

const valuesOf = (t?: TreatmentDetail): Values => ({
  specialtySlug: t?.card.specialtySlug ?? "",
  name: t?.card.name ?? "",
  summary: t?.card.summary ?? "",
  description: t?.description ?? "",
  steps: t?.steps.map(({ title, detail }) => ({ title, detail })) ?? [EMPTY_STEP],
  procedureDuration: t?.card.procedureDuration ?? "",
  hospitalStayMinDays: t ? String(t.hospitalStayMinDays) : "",
  hospitalStayMaxDays: t ? String(t.hospitalStayMaxDays) : "",
  indiaStayMinDays: t ? String(t.card.indiaStayMinDays) : "",
  indiaStayMaxDays: t ? String(t.card.indiaStayMaxDays) : "",
  included: t?.included.join("\n") ?? "",
  excluded: t?.excluded.join("\n") ?? "",
  additionalExpenses: t?.additionalExpenses.join("\n") ?? "",
  medicalDisclaimer: t?.medicalDisclaimer ?? DISCLAIMER,
  popular: t?.card.popular ?? false,
  published: t?.card.published ?? false,
});

// The output type of the form does not matter to the list of steps
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Steps({ control }: { control: Control<Values, any, any> }) {
  const { fields, append, remove, move } = useFieldArray({ control, name: "steps" });
  return (
    <div className="sm:col-span-2">
      <ol className="divide-y divide-line">
        {fields.map((f, i) => (
          <li key={f.id} className="grid gap-x-4 gap-y-3 py-5 first:pt-0 sm:grid-cols-[1fr_auto]">
            <div className="space-y-3">
              <TextField control={control} name={`steps.${i}.title`} label={`Step ${i + 1}`} maxLength={120} />
              <TextareaField control={control} name={`steps.${i}.detail`} label="What happens" rows={2} maxLength={600} />
            </div>
            <div className="flex items-start gap-1 sm:pt-6">
              <Button type="button" variant="ghost" size="icon" aria-label={`Move step ${i + 1} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                <ArrowUpIcon />
              </Button>
              <Button type="button" variant="ghost" size="icon" aria-label={`Move step ${i + 1} down`} disabled={i === fields.length - 1} onClick={() => move(i, i + 1)}>
                <ArrowDownIcon />
              </Button>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove step ${i + 1}`} disabled={fields.length === 1} onClick={() => remove(i)}>
                <Trash2Icon />
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <Button type="button" variant="outline" disabled={fields.length >= 12} onClick={() => append(EMPTY_STEP)}>
        <PlusIcon aria-hidden="true" />
        Add a step
      </Button>
    </div>
  );
}

function TreatmentForm({ treatment }: { treatment?: TreatmentDetail }) {
  const { errors, optional } = useMessages("common");
  const router = useRouter();
  const specialties = useSpecialtyOptions();
  return (
    <Panel>
      <ActionForm
        schema={treatmentSchema(errors)}
        values={valuesOf(treatment)}
        onSubmit={(v) => (treatment ? api.put<TreatmentDetail>(`/admin/treatments/${treatment.card.id}`, v) : api.post<TreatmentDetail>("/admin/treatments", v))}
        submit="Save"
        done="The treatment was saved"
        onDone={(t) => router.push(treatment ? "/admin/treatments" : `/admin/treatments/${t.card.slug}`)}
        extra={
          <Button asChild variant="ghost">
            <Link href="/admin/treatments">Cancel</Link>
          </Button>
        }
        className="space-y-7"
      >
        {({ control }) => (
          <>
            <FormGroup title="Overview" text="The website shows this in the catalogue and at the top of the page.">
              <TextField control={control} name="name" label="Name" maxLength={160} />
              <SelectField control={control} name="specialtySlug" label="Specialty" placeholder="Choose a specialty" options={specialties} />
              <TextareaField control={control} name="summary" label="In one sentence" className="sm:col-span-2" rows={2} maxLength={400} />
              <TextareaField control={control} name="description" label="Description" className="sm:col-span-2" rows={8} maxLength={6000} />
            </FormGroup>
            <FormGroup title="Time" text="Patients plan their journey with these figures.">
              <TextField control={control} name="procedureDuration" label="Length of the procedure" placeholder="2 to 3 hours" maxLength={80} className="sm:col-span-2" />
              <TextField control={control} name="hospitalStayMinDays" label="Days in hospital, at least" inputMode="numeric" />
              <TextField control={control} name="hospitalStayMaxDays" label="Days in hospital, at most" inputMode="numeric" />
              <TextField control={control} name="indiaStayMinDays" label="Days in India, at least" inputMode="numeric" />
              <TextField control={control} name="indiaStayMaxDays" label="Days in India, at most" inputMode="numeric" />
            </FormGroup>
            <FormGroup title="Steps" text="From the first review of the records to the way home.">
              <Steps control={control} />
            </FormGroup>
            <FormGroup title="Costs" text="One entry per line.">
              <TextareaField control={control} name="included" label="Usually included" rows={6} />
              <TextareaField control={control} name="excluded" label="Usually not included" rows={6} />
              <TextareaField control={control} name="additionalExpenses" label="Possible extra expenses" optional={optional} className="sm:col-span-2" rows={4} />
            </FormGroup>
            <FormGroup title="Publication" text="The notice stands on every page about this treatment.">
              <TextareaField control={control} name="medicalDisclaimer" label="Medical notice" className="sm:col-span-2" rows={3} maxLength={2000} />
              <CheckboxField control={control} name="published" label="Show this treatment on the website" />
              <CheckboxField control={control} name="popular" label="Show it on the first page" />
            </FormGroup>
          </>
        )}
      </ActionForm>
    </Panel>
  );
}

export const NewTreatment = () => (
  <>
    <PageHead back={{ href: "/admin/treatments", label: "All treatments" }} title="Add a treatment" text="Ask a doctor to read the medical text before you publish it." />
    <TreatmentForm />
  </>
);

export function EditTreatment({ slug }: { slug: string }) {
  const query = useApi<TreatmentDetail>(`/admin/treatments/${slug}`);
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(t) => (
        <>
          <PageHead back={{ href: "/admin/treatments", label: "All treatments" }} title={t.card.name} text={t.card.specialtyName}>
            <Button asChild variant="ghost">
              <Link href={`/admin/benchmarks?treatment=${slug}`}>Prices in India and abroad</Link>
            </Button>
            {t.card.published && (
              <Button asChild variant="outline">
                <a href={`/treatments/${slug}`} target="_blank" rel="noreferrer">
                  See it on the website
                </a>
              </Button>
            )}
          </PageHead>
          <TreatmentForm key={t.card.id} treatment={t} />
        </>
      )}
    </Loaded>
  );
}
