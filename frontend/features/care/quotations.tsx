"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ConfirmButton, FormDialog, ReasonDialog } from "@/components/form/action-form";
import { TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { ApiTable, Stacked } from "@/components/workspace/data-table";
import { Notice, PageHead, Panel } from "@/components/workspace/page";
import { PdfButton, QuotationSheet } from "@/components/workspace/sheets";
import { Loaded, PageSkeleton } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";
import { staffOptions } from "@/lib/labels";
import { dayIn, INDIA } from "@/lib/time";
import type { QuotationView } from "@/types/api";
import { validitySchema } from "@/validations/staff";
import type { CareArea } from "./shared";

/** The state of a quotation. While the patient decides, it also matters who has not confirmed it yet. */
export function QuotationState({ q }: { q: QuotationView }) {
  const open = [!q.hospitalConfirmedAt && "hospital", !q.doctorConfirmedAt && "doctor"].filter(Boolean).join(" and ");
  return (
    <span className="block">
      <Status value={q.status} label={q.status === "SENT" ? "With the patient" : undefined} />
      {q.status === "SENT" && <span className="mt-0.5 block text-sm text-slate">{open ? `Provisional, ${open} to confirm` : "Confirmed"}</span>}
    </span>
  );
}

export function QuotationList({ area }: { area: CareArea }) {
  const when = useWhen();
  const states = ["DRAFT", "SENT", "ACCEPTED", "DECLINED", "EXPIRED", "WITHDRAWN"].filter((s) => area === "hospital" || s !== "DRAFT");
  return (
    <>
      <PageHead title="Quotations" text={area === "hospital" ? "Start a new quotation from the case, after the doctor has assessed the patient." : "Confirm a quotation if it fits your treatment plan. The patient can accept it afterwards."} />
      <ApiTable<QuotationView>
        path={`/${area}/quotations`}
        label="Quotations"
        filters={[{ name: "status", label: "Status", all: "Every status", options: staffOptions(states) }]}
        href={(q) => `/${area}/quotations/${q.id}`}
        empty="No quotation matches"
        columns={[
          { head: "Quotation", cell: (q) => q.reference, className: "whitespace-nowrap" },
          { head: "Patient", cell: (q) => <Stacked main={q.patientName} sub={q.treatmentName} /> },
          { head: "Valid until", cell: (q) => when.date(q.validUntil), className: "whitespace-nowrap" },
          { head: "Status", cell: (q) => <QuotationState q={q} /> },
          { head: "Total", end: true, cell: (q) => <span className="font-semibold">{inr(q.totalInr)}</span> },
        ]}
      />
    </>
  );
}

function ValidityDialog({ q }: { q: QuotationView }) {
  const { errors } = useMessages("common");
  return (
    <FormDialog
      trigger={<Button variant="outline">Change the validity</Button>}
      title={`Validity of ${q.reference}`}
      text="The amounts stay as they are. The patient is informed of the new date."
      schema={validitySchema(errors)}
      values={{ validUntil: q.validUntil }}
      onSubmit={(v) => api.put<QuotationView>(`/hospital/quotations/${q.id}/validity`, v)}
      submit="Save"
      done="The patient was informed"
    >
      {({ control }) => <TextField control={control} name="validUntil" type="date" min={dayIn(INDIA, 1)} max={dayIn(INDIA, 180)} label="Valid until" />}
    </FormDialog>
  );
}

function HospitalActions({ q }: { q: QuotationView }) {
  const router = useRouter();
  const path = `/hospital/quotations/${q.id}`;
  if (q.status === "DRAFT") {
    return (
      <>
        <ConfirmButton
          trigger={<Button>Send to the patient</Button>}
          title={`Send ${q.reference} to ${q.patientName}?`}
          text="It stays provisional until your hospital and the doctor have confirmed it. A quotation that you sent for this case before is replaced."
          confirm="Send"
          onConfirm={() => api.post(`${path}/send`)}
          done="The quotation was sent"
        />
        <Button asChild variant="outline">
          <Link href={`/hospital/quotations/${q.id}/edit`}>Edit</Link>
        </Button>
        <ConfirmButton
          trigger={<Button variant="ghost">Delete</Button>}
          title="Delete this draft?"
          confirm="Delete"
          danger
          onConfirm={async () => {
            await api.delete(path);
            router.replace("/hospital/quotations");
          }}
          done="The draft was deleted"
        />
      </>
    );
  }
  if (q.status !== "SENT") return null;
  return (
    <>
      {!q.hospitalConfirmedAt && (
        <ConfirmButton
          trigger={<Button>Confirm for the hospital</Button>}
          title="Confirm these amounts?"
          text="Your hospital is bound to them until the quotation expires, as far as the treatment follows the plan."
          confirm="Confirm"
          onConfirm={() => api.post(`${path}/confirm`)}
          done="The quotation was confirmed"
        />
      )}
      <ValidityDialog q={q} />
      <ReasonDialog
        trigger={<Button variant="ghost">Withdraw</Button>}
        title="Withdraw this quotation?"
        text="The patient can no longer accept it and reads your reason."
        label="Reason"
        submit="Withdraw"
        danger
        onSubmit={(reason) => api.post(`${path}/withdraw`, { reason })}
        done="The quotation was withdrawn"
      />
    </>
  );
}

export function QuotationDetail({ area, id }: { area: CareArea; id: string }) {
  const when = useWhen();
  const query = useApi<QuotationView>(`/quotations/${id}`);
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(q) => (
        <>
          <PageHead back={{ href: `/${area}/quotations`, label: "All quotations" }} title={q.reference} text={`${q.patientName} · ${q.treatmentName} · ${q.inquiryReference}`}>
            {q.status !== "DRAFT" && <PdfButton path={`/quotations/${id}/pdf`} />}
          </PageHead>
          <section className="mb-6 flex flex-wrap items-center justify-between gap-5 sheet rounded-3xl p-5 sm:px-6">
            <QuotationState q={q} />
            <div className="flex flex-wrap gap-2 empty:hidden">
              <Button asChild variant="outline">
                <Link href={`/${area}/cases/${q.caseId}`}>Open the case</Link>
              </Button>
              {area === "hospital" && <HospitalActions q={q} />}
              {area === "doctor" && q.status === "SENT" && !q.doctorConfirmedAt && (
                <ConfirmButton
                  trigger={<Button>Confirm the quotation</Button>}
                  title="Does this quotation fit your plan?"
                  text="You confirm the treatment and the estimated stay. The hospital confirms the amounts."
                  confirm="Confirm"
                  onConfirm={() => api.post(`/doctor/quotations/${id}/confirm`)}
                  done="The quotation was confirmed"
                />
              )}
            </div>
          </section>
          {q.responseNote && (
            <Notice className="mb-6" title={`${q.status === "WITHDRAWN" ? "Reason" : "Answer of the patient"}${q.respondedAt ? `, ${when.date(q.respondedAt)}` : ""}`}>
              {q.responseNote}
            </Notice>
          )}
          <Panel title={q.title}>
            <QuotationSheet quotation={q} />
          </Panel>
        </>
      )}
    </Loaded>
  );
}
