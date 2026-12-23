"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useFieldArray, useWatch, type Control } from "react-hook-form";
import { ActionForm } from "@/components/form/action-form";
import { SelectField, TextareaField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { PageHead, Panel } from "@/components/workspace/page";
import { Loaded, PageSkeleton } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";
import { dayIn } from "@/lib/time";
import type { AgencyPatientDetail, InvoiceView } from "@/types/api";
import { invoiceSchema } from "@/validations/agency";
import { INDIA } from "@/validations/common";
import { amountOf } from "@/validations/staff";
import { INVOICE_TYPES } from "./invoices";
import { PatientField, useHospitals } from "./shared";

interface Line {
  description: string;
  quantity: string;
  unitAmountInr: string;
}
interface Values {
  patientId: string;
  type: string;
  hospitalId: string;
  dueDate: string;
  taxPercent: string;
  note: string;
  items: Line[];
}
const EMPTY: Line = { description: "", quantity: "1", unitAmountInr: "" };
const product = (l: Line) => amountOf(l.quantity) * amountOf(l.unitAmountInr);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Form = Control<Values, any, any>;

function Head({ control, patient }: { control: Form; patient?: { id: string; name: string } }) {
  const { optional } = useMessages("common");
  const types = useMessages("workspace").invoiceTypes;
  const type = useWatch({ control, name: "type" });
  const hospitals = useHospitals() ?? [];
  return (
    <Panel title="Invoice">
      <div className="grid gap-5 sm:grid-cols-2">
        {patient ? (
          <div>
            <p className="text-sm font-medium">Patient</p>
            <p className="mt-2.5">{patient.name}</p>
          </div>
        ) : (
          <PatientField control={control} name="patientId" />
        )}
        <SelectField control={control} name="type" label="Kind" hint="Never mix fees of the agency with charges of a hospital." options={INVOICE_TYPES.map((value) => ({ value, label: types[value] }))} />
        {type !== "AGENCY_SERVICE" && (
          <SelectField
            control={control}
            name="hospitalId"
            label="Hospital"
            optional={type === "HOSPITAL" ? undefined : optional}
            placeholder="Choose a hospital"
            options={hospitals.map((h) => ({ value: h.id, label: `${h.name}, ${h.city}` }))}
          />
        )}
        <TextField control={control} name="dueDate" type="date" min={dayIn(INDIA)} label="Due" />
        {type !== "AGENCY_SERVICE" && <TextField control={control} name="taxPercent" label="Tax in percent" optional={optional} inputMode="decimal" placeholder="0" />}
        <TextareaField control={control} name="note" label="Note for the patient" optional={optional} className="sm:col-span-2" rows={2} maxLength={600} />
      </div>
    </Panel>
  );
}

function Items({ control }: { control: Form }) {
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const [items, type, tax] = useWatch({ control, name: ["items", "type", "taxPercent"] });
  const subtotal = items.reduce((sum, l) => sum + product(l), 0);
  const own = type === "AGENCY_SERVICE";
  return (
    <Panel title="Lines" text="All amounts are in Indian rupees.">
      <ul className="divide-y divide-line">
        {fields.map((f, i) => (
          <li key={f.id} className="grid gap-x-4 gap-y-3 py-5 first:pt-0 sm:grid-cols-12">
            <TextField control={control} name={`items.${i}.description`} label="Description" className="sm:col-span-12 lg:col-span-6" maxLength={300} />
            <TextField control={control} name={`items.${i}.quantity`} label="Quantity" className="sm:col-span-3 lg:col-span-1" inputMode="numeric" />
            <TextField control={control} name={`items.${i}.unitAmountInr`} label="Unit price" className="sm:col-span-4 lg:col-span-2" inputMode="decimal" placeholder="0" />
            <div className="flex items-end justify-between gap-3 sm:col-span-5 lg:col-span-3">
              <p className="pb-2.5 font-semibold tabular-nums">{inr(product(items[i] ?? f))}</p>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove line ${i + 1}`} disabled={fields.length === 1} onClick={() => remove(i)}>
                <Trash2Icon />
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
        <Button type="button" variant="outline" disabled={fields.length >= 40} onClick={() => append(EMPTY)}>
          <PlusIcon aria-hidden="true" />
          Add a line
        </Button>
        <div className="text-end">
          <p className="text-lg">
            {own ? "Total before tax" : "Total"} <span className="ms-3 font-semibold tabular-nums">{inr(own ? subtotal : subtotal * (1 + amountOf(tax) / 100))}</span>
          </p>
          {own && <p className="mt-1 text-sm text-slate">The tax on agency fees is added when you save.</p>}
        </div>
      </div>
    </Panel>
  );
}

function Editor({ id, values, patient }: { id?: string; values: Values; patient?: { id: string; name: string } }) {
  const { errors } = useMessages("common");
  const router = useRouter();
  return (
    <ActionForm
      schema={invoiceSchema(errors)}
      values={values}
      onSubmit={(v) => (id ? api.put<InvoiceView>(`/agency/invoices/${id}`, v) : api.post<InvoiceView>("/agency/invoices", v))}
      submit="Save the draft"
      done="The draft was saved"
      onDone={(i) => router.push(`/coordinator/invoices/${i.id}`)}
      extra={
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
      }
      className="space-y-6"
    >
      {({ control }) => (
        <>
          <Head control={control} patient={patient} />
          <Items control={control} />
        </>
      )}
    </ActionForm>
  );
}

export function NewInvoice({ patientId }: { patientId?: string }) {
  const query = useApi<AgencyPatientDetail>(patientId ? `/agency/patients/${patientId}` : null);
  const values: Values = { patientId: patientId ?? "", type: "AGENCY_SERVICE", hospitalId: "", dueDate: dayIn(INDIA, 14), taxPercent: "", note: "", items: [EMPTY] };
  const back = patientId ? { href: `/coordinator/patients/${patientId}?tab=payments`, label: "Back to the patient" } : { href: "/coordinator/invoices", label: "All invoices" };
  return (
    <>
      <PageHead back={back} title="New invoice" text="It is saved as a draft first. The patient sees it after you send it." />
      {patientId ? <Loaded query={query}>{({ profile }) => <Editor values={values} patient={{ id: profile.id, name: `${profile.fullName}, ${profile.patientNumber}` }} />}</Loaded> : <Editor values={values} />}
    </>
  );
}

export function EditInvoice({ id }: { id: string }) {
  const query = useApi<InvoiceView>(`/invoices/${id}`);
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(i) => (
        <>
          <PageHead back={{ href: `/coordinator/invoices/${id}`, label: i.number }} title={`Edit ${i.number}`} />
          <Editor
            id={id}
            patient={{ id: i.patientId, name: `${i.patientName}, ${i.patientNumber}` }}
            values={{
              patientId: i.patientId,
              type: i.type,
              hospitalId: i.hospitalId ?? "",
              dueDate: i.dueDate,
              taxPercent: i.subtotalInr > 0 && i.taxInr > 0 ? String(Math.round((i.taxInr / i.subtotalInr) * 10_000) / 100) : "",
              note: i.note ?? "",
              items: i.items.map((l) => ({ description: l.description, quantity: String(l.quantity), unitAmountInr: String(l.unitAmountInr) })),
            }}
          />
        </>
      )}
    </Loaded>
  );
}
