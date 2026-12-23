"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useFieldArray, useWatch, type Control } from "react-hook-form";
import { ActionForm } from "@/components/form/action-form";
import { CheckboxField, SelectField, TextareaField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { PageHead, Panel } from "@/components/workspace/page";
import { Loaded, PageSkeleton } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";
import { dayIn } from "@/lib/time";
import type { CaseDetail, ChargeCategory, ConsultationView, PageResponse, QuotationView } from "@/types/api";
import { INDIA } from "@/validations/common";
import { amountOf, quotationSchema } from "@/validations/staff";

interface Line {
  category: string;
  description: string;
  quantity: string;
  unitAmountInr: string;
  estimate: boolean;
}
interface Values {
  title: string;
  estimatedStayDays: string;
  estimatedRecoveryDays: string;
  validUntil: string;
  items: Line[];
  exclusions: string;
  terms: string;
}

const CATEGORIES: ChargeCategory[] = ["HOSPITAL_CHARGES", "PROCEDURE", "DOCTOR_FEES", "ROOM", "MEDICATION", "DIAGNOSTICS", "CONSULTATION", "ADDITIONAL"];
/** Nobody knows these amounts exactly before the treatment. The backend marks them in any case. */
const ALWAYS_ESTIMATE = ["MEDICATION", "DIAGNOSTICS"];
const TERMS = "The amounts cover the treatment as described. If the treatment has to change for medical reasons, the hospital talks to the patient before it causes further costs. The final bill follows the treatment that was given.";
const line = (category: ChargeCategory, quantity = "1"): Line => ({ category, description: "", quantity, unitAmountInr: "", estimate: ALWAYS_ESTIMATE.includes(category) });

const product = (l: Line) => amountOf(l.quantity) * amountOf(l.unitAmountInr);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Items({ control }: { control: Control<Values, any, any> }) {
  const labels = useMessages("workspace").charges;
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const items = useWatch({ control, name: "items" });
  return (
    <Panel title="Costs" text="One line for each kind of cost. All amounts are in Indian rupees.">
      <ul className="divide-y divide-line">
        {fields.map((f, i) => (
          <li key={f.id} className="grid gap-x-4 gap-y-3 py-5 first:pt-0 sm:grid-cols-12">
            <SelectField control={control} name={`items.${i}.category`} label="Kind of cost" className="sm:col-span-5 lg:col-span-3" options={CATEGORIES.map((c) => ({ value: c, label: labels[c] }))} />
            <TextField control={control} name={`items.${i}.description`} label="Description" className="sm:col-span-7 lg:col-span-4" maxLength={300} />
            <TextField control={control} name={`items.${i}.quantity`} label="Quantity" className="sm:col-span-3 lg:col-span-1" inputMode="numeric" />
            <TextField control={control} name={`items.${i}.unitAmountInr`} label="Unit price" className="sm:col-span-4 lg:col-span-2" inputMode="decimal" placeholder="0" />
            <div className="flex items-end justify-between gap-3 sm:col-span-5 lg:col-span-2">
              <p className="pb-2.5 font-semibold tabular-nums">{inr(product(items[i] ?? f))}</p>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove line ${i + 1}`} disabled={fields.length === 1} onClick={() => remove(i)}>
                <Trash2Icon />
              </Button>
            </div>
            <CheckboxField control={control} name={`items.${i}.estimate`} label="This amount is an estimate" className="sm:col-span-12" />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
        <Button type="button" variant="outline" disabled={fields.length >= 60} onClick={() => append(line("ADDITIONAL"))}>
          <PlusIcon aria-hidden="true" />
          Add a line
        </Button>
        <p className="text-lg">
          Total <span className="ms-3 font-semibold tabular-nums">{inr(items.reduce((sum, l) => sum + product(l), 0))}</span>
        </p>
      </div>
    </Panel>
  );
}

function Editor({ id, caseId, values }: { id?: string; caseId: string; values: Values }) {
  const { errors, optional } = useMessages("common");
  const router = useRouter();
  return (
    <ActionForm
      schema={quotationSchema(errors)}
      values={values}
      onSubmit={(v) => (id ? api.put<QuotationView>(`/hospital/quotations/${id}`, { ...v, caseId }) : api.post<QuotationView>("/hospital/quotations", { ...v, caseId }))}
      submit="Save the draft"
      done="The draft was saved"
      onDone={(q) => router.push(`/hospital/quotations/${q.id}`)}
      extra={
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
      }
      className="space-y-6"
    >
      {({ control }) => (
        <>
          <Panel title="Treatment">
            <div className="grid gap-5 sm:grid-cols-3">
              <TextField control={control} name="title" label="Treatment as planned" className="sm:col-span-3" maxLength={200} />
              <TextField control={control} name="estimatedStayDays" label="Hospital stay in days" inputMode="numeric" />
              <TextField control={control} name="estimatedRecoveryDays" label="Recovery in days after discharge" inputMode="numeric" />
              <TextField control={control} name="validUntil" type="date" min={dayIn(INDIA, 1)} max={dayIn(INDIA, 180)} label="Valid until" />
            </div>
          </Panel>
          <Items control={control} />
          <Panel title="Limits">
            <div className="space-y-5">
              <TextareaField control={control} name="exclusions" label="Not included" optional={optional} hint="One entry per line, for example flights or treatment of other conditions." rows={4} />
              <TextareaField control={control} name="terms" label="Conditions" rows={5} maxLength={6000} />
            </div>
          </Panel>
        </>
      )}
    </ActionForm>
  );
}

export function NewQuotation({ caseId }: { caseId: string }) {
  const query = useApi<CaseDetail>(`/hospital/inquiries/${caseId}`);
  const consultations = useApi<PageResponse<ConsultationView>>("/hospital/consultations", { params: { caseId, size: 20 } });
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {({ summary }) => (
        <>
          <PageHead back={{ href: `/hospital/cases/${caseId}`, label: "Back to the case" }} title="New quotation" text={`${summary.patientName} · ${summary.treatmentName} · ${summary.reference}`} />
          <Loaded query={consultations}>
            {(page) => {
              const assessment = page.items.find((c) => c.assessment)?.assessment;
              const stay = assessment?.estimatedStayDays;
              return (
                <Editor
                  caseId={caseId}
                  values={{
                    title: summary.treatmentName,
                    estimatedStayDays: stay == null ? "" : String(stay),
                    estimatedRecoveryDays: assessment?.estimatedRecoveryDays == null ? "" : String(assessment.estimatedRecoveryDays),
                    validUntil: dayIn(INDIA, 45),
                    items: [line("HOSPITAL_CHARGES"), line("PROCEDURE"), line("DOCTOR_FEES"), line("ROOM", String(stay || 1)), line("MEDICATION"), line("DIAGNOSTICS")],
                    exclusions: "Flights, visa and accommodation outside the hospital\nTreatment of conditions found after admission",
                    terms: TERMS,
                  }}
                />
              );
            }}
          </Loaded>
        </>
      )}
    </Loaded>
  );
}

export function EditQuotation({ id }: { id: string }) {
  const query = useApi<QuotationView>(`/quotations/${id}`);
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(q) => (
        <>
          <PageHead back={{ href: `/hospital/quotations/${id}`, label: q.reference }} title={`Edit ${q.reference}`} text={`${q.patientName} · ${q.treatmentName} · ${q.inquiryReference}`} />
          <Editor
            id={id}
            caseId={q.caseId}
            values={{
              title: q.title,
              estimatedStayDays: String(q.estimatedStayDays),
              estimatedRecoveryDays: String(q.estimatedRecoveryDays),
              validUntil: q.validUntil,
              items: q.items.map((x) => ({ category: x.category, description: x.description, quantity: String(x.quantity), unitAmountInr: String(x.unitAmountInr), estimate: x.estimate })),
              exclusions: q.exclusions.join("\n"),
              terms: q.terms,
            }}
          />
        </>
      )}
    </Loaded>
  );
}
