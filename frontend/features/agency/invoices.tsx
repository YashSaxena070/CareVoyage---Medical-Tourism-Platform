"use client";

import Link from "next/link";
import { useState } from "react";
import { ConfirmButton, FormDialog, ReasonDialog } from "@/components/form/action-form";
import { SelectField, TextareaField, TextField } from "@/components/form/fields";
import { Facts } from "@/components/site/section";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ApiTable, DataTable, RowActions, Stacked, type Column } from "@/components/workspace/data-table";
import { Notice, PageHead, Panel, Section } from "@/components/workspace/page";
import { InvoiceSheet, PdfButton } from "@/components/workspace/sheets";
import { Loaded, PageSkeleton } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { TabLinks, useTab } from "@/components/workspace/tab-links";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { inr, money } from "@/lib/format";
import { staffLabel } from "@/lib/labels";
import { dayIn } from "@/lib/time";
import type { InvoiceStatus, InvoiceType, InvoiceView, PageResponse, PaymentStatus, PaymentStep, PaymentView, RefundStatus, RefundView } from "@/types/api";
import { receivedSchema, refundSchema } from "@/validations/agency";
import { INDIA } from "@/validations/common";

const INVOICE: Record<InvoiceStatus, string> = { DRAFT: "Draft", ISSUED: "Waiting for payment", PARTIALLY_PAID: "Partly paid", PAID: "Paid", VOID: "Cancelled" };
const PAYMENT: Record<PaymentStatus, string> = { CREATED: "Not finished", AUTHORIZED: "Being confirmed", CAPTURED: "Paid", FAILED: "Failed", PARTIALLY_REFUNDED: "Partly refunded", REFUNDED: "Refunded" };
const REFUND: Record<RefundStatus, string> = { REQUESTED: "Waiting for approval", PROCESSING: "Being paid out", COMPLETED: "Refunded", REJECTED: "Rejected", FAILED: "Failed" };
export const INVOICE_TYPES: InvoiceType[] = ["AGENCY_SERVICE", "CONSULTATION", "TRAVEL", "ACCOMMODATION", "HOSPITAL", "OTHER"];

const optionsOf = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));
export const InvoiceState = ({ i }: { i: InvoiceView }) => (i.overdue ? <Status value="OVERDUE" tone="bad" label="Overdue" /> : <Status value={i.status} label={INVOICE[i.status]} />);
export const PaymentState = ({ status }: { status: PaymentStatus }) => <Status value={status} label={PAYMENT[status]} />;
export const RefundState = ({ status }: { status: RefundStatus }) => <Status value={status} label={REFUND[status]} />;
export const PAYMENT_OPTIONS = optionsOf(PAYMENT);
export const REFUND_OPTIONS = optionsOf(REFUND);

export function useInvoiceColumns(withPatient = true): Column<InvoiceView>[] {
  const types = useMessages("workspace").invoiceTypes;
  const when = useWhen();
  return [
    { head: "Invoice", cell: (i) => <Stacked main={i.number} sub={types[i.type]} />, className: "whitespace-nowrap" },
    ...(withPatient ? [{ head: "Patient", cell: (i: InvoiceView) => <Stacked main={i.patientName} sub={i.patientNumber} /> }] : []),
    { head: "Hospital", cell: (i) => i.hospitalName ?? "–" },
    { head: "Due", cell: (i) => when.date(i.dueDate), className: "whitespace-nowrap" },
    { head: "Status", cell: (i) => <InvoiceState i={i} /> },
    { head: "Still open", end: true, cell: (i) => (i.status === "DRAFT" || i.status === "VOID" ? "–" : inr(i.outstandingInr)) },
    { head: "Total", end: true, cell: (i) => <span className="font-semibold text-ink-950">{inr(i.totalInr)}</span> },
  ];
}

function RefundDialog({ payment: p }: { payment: PaymentView }) {
  const { errors } = useMessages("common");
  const available = p.amountInr - p.refundedInr;
  return (
    <FormDialog
      trigger={
        <Button variant="outline" size="sm" aria-label={`Ask for a refund of ${p.reference}`}>
          Refund
        </Button>
      }
      title={`Refund for ${p.reference}`}
      text="An administrator has to approve the refund. After that the money goes back the way it came."
      schema={refundSchema(errors, available)}
      values={{ amountInr: String(available), reason: "" }}
      onSubmit={(v) => api.post<RefundView>("/agency/refunds", { ...v, paymentId: p.id })}
      submit="Ask for approval"
      done="The administrators were informed"
    >
      {({ control }) => (
        <>
          <TextField control={control} name="amountInr" label="Amount in rupees" hint={`At most ${inr(available)}`} inputMode="decimal" />
          <TextareaField control={control} name="reason" label="Reason" rows={3} maxLength={600} />
        </>
      )}
    </FormDialog>
  );
}

function Trail({ id }: { id: string }) {
  const when = useWhen();
  const query = useApi<PaymentStep[]>(`/agency/payments/${id}/trail`);
  return (
    <Loaded query={query}>
      {(steps) => (
        <ol className="divide-y divide-line">
          {steps.map((s, i) => (
            <li key={i} className="py-3 first:pt-0 last:pb-0">
              <p className="text-sm font-medium text-ink-950">{staffLabel(s.action)}</p>
              <p className="text-sm leading-6 break-words text-slate">{[s.detail, s.actor ?? "Automatic", when.dateTime(s.at)].filter(Boolean).join(" · ")}</p>
            </li>
          ))}
        </ol>
      )}
    </Loaded>
  );
}

/** Everything that happened to one payment: started, messages of the provider, refunds. */
export function TrailDialog({ payment: p }: { payment: PaymentView }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={`History of ${p.reference}`}>
          History
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader className="pe-8">
          <DialogTitle className="text-xl leading-snug">{p.reference}</DialogTitle>
          <DialogDescription className="leading-6">Every step of this payment. Nobody can change this list.</DialogDescription>
        </DialogHeader>
        {open && <Trail id={p.id} />}
      </DialogContent>
    </Dialog>
  );
}

export function usePaymentColumns(withPatient = true): Column<PaymentView>[] {
  const when = useWhen();
  return [
    { head: "Payment", cell: (p) => <Stacked main={p.reference} sub={when.dateTime(p.paidAt ?? p.createdAt)} />, className: "whitespace-nowrap" },
    ...(withPatient ? [{ head: "Patient", cell: (p: PaymentView) => p.patientName }] : []),
    {
      head: "Invoice",
      cell: (p) => (
        <Link href={`/coordinator/invoices/${p.invoiceId}`} className="font-medium text-brand-700 hover:underline">
          {p.invoiceNumber}
        </Link>
      ),
      className: "whitespace-nowrap",
    },
    { head: "Way", cell: (p) => <Stacked main={p.method ?? "–"} sub={p.provider === "OFFLINE" ? "Entered by hand" : p.provider === "SANDBOX" ? "Test payment" : staffLabel(p.provider)} /> },
    { head: "Status", cell: (p) => <Stacked main={<PaymentState status={p.status} />} sub={p.failureReason} /> },
    {
      head: "Amount",
      end: true,
      cell: (p) => (
        <Stacked
          main={<span className="font-semibold text-ink-950">{inr(p.amountInr)}</span>}
          sub={[p.amount !== null && p.currency !== "INR" && `charged as ${money(p.amount, p.currency)}`, p.refundedInr > 0 && `${inr(p.refundedInr)} refunded`, p.refundPending && "refund on its way"].filter(Boolean).join(", ")}
        />
      ),
    },
    {
      head: "Action",
      end: true,
      cell: (p) => (
        <RowActions>
          <TrailDialog payment={p} />
          {(p.status === "CAPTURED" || p.status === "PARTIALLY_REFUNDED") && <RefundDialog payment={p} />}
        </RowActions>
      ),
    },
  ];
}

export function useRefundColumns(withPatient = true): Column<RefundView>[] {
  const when = useWhen();
  return [
    { head: "Payment", cell: (r) => <Stacked main={r.paymentReference} sub={r.invoiceNumber} />, className: "whitespace-nowrap" },
    ...(withPatient ? [{ head: "Patient", cell: (r: RefundView) => r.patientName }] : []),
    { head: "Reason", cell: (r) => <Stacked main={r.reason} sub={r.decisionNote && `Decision: ${r.decisionNote}`} /> },
    { head: "Asked by", cell: (r) => <Stacked main={r.requestedByName} sub={when.date(r.createdAt)} /> },
    { head: "Status", cell: (r) => <Stacked main={<RefundState status={r.status} />} sub={r.decidedByName} /> },
    { head: "Amount", end: true, cell: (r) => <span className="font-semibold text-ink-950">{inr(r.amountInr)}</span> },
  ];
}

const TABS = [
  { key: "", label: "Invoices" },
  { key: "payments", label: "Payments" },
  { key: "refunds", label: "Refunds" },
];

export function InvoiceCentre() {
  const tab = useTab(TABS);
  const types = useMessages("workspace").invoiceTypes;
  const invoices = useInvoiceColumns();
  const payments = usePaymentColumns();
  const refunds = useRefundColumns();
  return (
    <>
      <PageHead title="Invoices" text="Fees of the agency and charges of the hospitals stay on separate invoices. Every amount is stored in rupees.">
        <Button asChild>
          <Link href="/coordinator/invoices/new">New invoice</Link>
        </Button>
      </PageHead>
      <TabLinks label="Parts of the money area" tabs={TABS} current={tab} />
      {tab === "payments" ? (
        <ApiTable<PaymentView> key="payments" path="/agency/payments" label="Payments" filters={[{ name: "status", label: "Status", all: "Every status", options: PAYMENT_OPTIONS }]} empty="No payment matches" columns={payments} />
      ) : tab === "refunds" ? (
        <ApiTable<RefundView> key="refunds" path="/agency/refunds" label="Refunds" filters={[{ name: "status", label: "Status", all: "Every status", options: REFUND_OPTIONS }]} empty="No refund matches" columns={refunds} />
      ) : (
        <ApiTable<InvoiceView>
          key="invoices"
          path="/agency/invoices"
          label="Invoices"
          filters={[
            { name: "status", label: "Status", all: "Every status", options: optionsOf(INVOICE) },
            { name: "type", label: "Kind", all: "Every kind", options: INVOICE_TYPES.map((value) => ({ value, label: types[value] })) },
            { name: "overdue", label: "Due", all: "Any time", options: [{ value: "true", label: "Overdue" }] },
          ]}
          href={(i) => `/coordinator/invoices/${i.id}`}
          empty="No invoice matches"
          columns={invoices}
        />
      )}
    </>
  );
}

const next = (i: InvoiceView) =>
  ({
    DRAFT: "Check the lines and the due date. The patient sees the invoice after you send it.",
    ISSUED: i.payableOnline ? "The patient can pay online. Enter money here that arrived by bank transfer." : "The patient pays the hospital directly. Enter the payment here when the hospital confirms it.",
    PARTIALLY_PAID: `${inr(i.outstandingInr)} are still open.`,
    PAID: "Everything is paid.",
    VOID: "The patient does not have to pay this invoice.",
  })[i.status];

function ReceivedDialog({ invoice: i }: { invoice: InvoiceView }) {
  const { errors } = useMessages("common");
  return (
    <FormDialog
      trigger={<Button>Enter a payment</Button>}
      title={`Payment for ${i.number}`}
      text="For money that has already arrived outside the website. Payments by card are entered automatically."
      schema={receivedSchema(errors, i.outstandingInr)}
      values={{ amountInr: String(i.outstandingInr), method: "Bank transfer", receivedOn: dayIn(INDIA) }}
      onSubmit={(v) => api.post<PaymentView>(`/agency/invoices/${i.id}/record-payment`, v)}
      submit="Save the payment"
      done="The payment was saved"
    >
      {({ control }) => (
        <>
          <TextField control={control} name="amountInr" label="Amount in rupees" hint={`${inr(i.outstandingInr)} are open`} inputMode="decimal" />
          <SelectField control={control} name="method" label="How was it paid?" options={["Bank transfer", "Paid at the hospital", "Cash", "Cheque"].map((value) => ({ value, label: value }))} />
          <TextField control={control} name="receivedOn" type="date" max={dayIn(INDIA)} label="Received on" />
        </>
      )}
    </FormDialog>
  );
}

function Actions({ invoice: i }: { invoice: InvoiceView }) {
  const path = `/agency/invoices/${i.id}`;
  return (
    <>
      {i.status === "DRAFT" && (
        <>
          <ConfirmButton
            trigger={<Button>Send to the patient</Button>}
            title={`Send ${i.number}?`}
            text={`${i.patientName} receives an invoice of ${inr(i.totalInr)}. After that the lines can no longer be changed.`}
            confirm="Send"
            onConfirm={() => api.post<InvoiceView>(`${path}/issue`)}
            done="The patient was informed"
          />
          <Button asChild variant="outline">
            <Link href={`/coordinator/invoices/${i.id}/edit`}>Change</Link>
          </Button>
        </>
      )}
      {(i.status === "ISSUED" || i.status === "PARTIALLY_PAID") && <ReceivedDialog invoice={i} />}
      {(i.status === "DRAFT" || i.status === "ISSUED") && (
        <ReasonDialog
          trigger={<Button variant="ghost">Cancel the invoice</Button>}
          title={`Cancel ${i.number}?`}
          text="A cancelled invoice stays in the records, but nobody can pay it any more."
          label="Reason"
          submit="Cancel it"
          danger
          max={600}
          onSubmit={(note) => api.post<InvoiceView>(`${path}/void`, { note })}
          done="The invoice was cancelled"
        />
      )}
    </>
  );
}

export function AgencyInvoice({ id }: { id: string }) {
  const types = useMessages("workspace").invoiceTypes;
  const when = useWhen();
  const query = useApi<InvoiceView>(`/invoices/${id}`);
  const payments = useApi<PageResponse<PaymentView>>("/agency/payments", { params: { invoiceId: id, size: 50 } });
  const refunds = useApi<PageResponse<RefundView>>(query.data ? "/agency/refunds" : null, { params: { patientId: query.data?.patientId, size: 50 } });
  const paymentColumns = usePaymentColumns(false).filter((c) => c.head !== "Invoice");
  const refundColumns = useRefundColumns(false);
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(i) => {
        const returned = refunds.data?.items.filter((r) => r.invoiceNumber === i.number) ?? [];
        return (
          <>
            <PageHead back={{ href: "/coordinator/invoices", label: "All invoices" }} title={i.number} text={`${types[i.type]} · ${i.patientName}`}>
              <PdfButton path={`/invoices/${i.id}/pdf`} />
              <Button asChild variant="outline">
                <Link href={`/coordinator/patients/${i.patientId}?tab=payments`}>Open the patient</Link>
              </Button>
            </PageHead>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="min-w-0 space-y-6">
                <section className="rounded-xl bg-brand-50 p-5 ring-1 ring-brand-700/15 ring-inset sm:p-6">
                  <InvoiceState i={i} />
                  <p className="mt-2 max-w-2xl leading-7">{next(i)}</p>
                  <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
                    <Actions invoice={i} />
                  </div>
                </section>
                <Panel title="Invoice">
                  <InvoiceSheet invoice={i} />
                </Panel>
                {!!payments.data?.items.length && (
                  <Section title="Payments">
                    <DataTable label="Payments" rows={payments.data.items} columns={paymentColumns} />
                  </Section>
                )}
                {returned.length > 0 && (
                  <Section title="Refunds">
                    <DataTable label="Refunds" rows={returned} columns={refundColumns} />
                  </Section>
                )}
              </div>
              <div className="space-y-6">
                <Panel title="Details">
                  <Facts
                    items={[
                      ["Patient", `${i.patientName}, ${i.patientNumber}`],
                      ["Kind", types[i.type]],
                      ...(i.hospitalName ? ([["Hospital", i.hospitalName]] as [string, string][]) : []),
                      ...(i.quotationReference ? ([["Quotation", i.quotationReference]] as [string, string][]) : []),
                      ["Due", when.date(i.dueDate)],
                      ["Sent", i.issuedAt ? when.dateTime(i.issuedAt) : "Not yet"],
                    ]}
                  />
                </Panel>
                {i.status === "VOID" && i.note && <Notice title="Reason">{i.note}</Notice>}
              </div>
            </div>
          </>
        );
      }}
    </Loaded>
  );
}
