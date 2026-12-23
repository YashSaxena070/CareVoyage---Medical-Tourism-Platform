"use client";

import { ApiTable, Stacked } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { Status } from "@/components/workspace/status";
import { TabLinks, useTab } from "@/components/workspace/tab-links";
import { PAYMENT_OPTIONS, usePaymentColumns } from "@/features/agency/invoices";
import { useWhen } from "@/hooks/use-when";
import { staffLabel } from "@/lib/labels";
import type { PaymentView, WebhookEventView } from "@/types/api";

const TABS = [
  { key: "", label: "Payments" },
  { key: "events", label: "Messages from the gateway" },
];
const EVENTS: Record<string, string> = { PROCESSED: "Processed", IGNORED: "Not needed", FAILED: "Failed" };

export function Payments() {
  const when = useWhen();
  const tab = useTab(TABS);
  const columns = usePaymentColumns();
  return (
    <>
      <PageHead title="Payments" text="The payment provider keeps the card details. This platform stores only the reference, the amount and the result." />
      <TabLinks label="Parts of the payment area" tabs={TABS} current={tab} />
      {tab === "" ? (
        <ApiTable<PaymentView> key="payments" path="/agency/payments" label="Payments" filters={[{ name: "status", label: "Status", all: "Every status", options: PAYMENT_OPTIONS }]} empty="No payment matches" columns={columns} />
      ) : (
        <ApiTable<WebhookEventView>
          key="events"
          path="/admin/webhook-events"
          label="Messages from the gateway"
          filters={[{ name: "status", label: "Result", all: "Every result", options: Object.entries(EVENTS).map(([value, label]) => ({ value, label })) }]}
          empty="No message has arrived yet"
          columns={[
            { head: "Received", cell: (e) => when.dateTime(e.receivedAt), className: "whitespace-nowrap" },
            { head: "Event", cell: (e) => <Stacked main={e.eventType} sub={staffLabel(e.provider)} /> },
            { head: "Number", cell: (e) => <span className="break-all">{e.eventId}</span> },
            { head: "Payment", cell: (e) => e.paymentReference ?? "–", className: "whitespace-nowrap" },
            { head: "Result", cell: (e) => <Stacked main={<Status value={e.status} label={EVENTS[e.status]} />} sub={e.detail} /> },
          ]}
        />
      )}
    </>
  );
}
