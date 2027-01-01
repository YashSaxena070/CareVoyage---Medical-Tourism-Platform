"use client";

import { useState } from "react";
import { Tag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { ApiTable, Stacked } from "@/components/workspace/data-table";
import { Details, Notice, PageHead, Panel } from "@/components/workspace/page";
import { Loaded } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { TabLinks, useTab } from "@/components/workspace/tab-links";
import { PAYMENT_OPTIONS, usePaymentColumns } from "@/features/agency/invoices";
import { useAction, useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { api } from "@/lib/api";
import { staffLabel } from "@/lib/labels";
import type { GatewayCheck, GatewayView, PaymentView, WebhookEventView } from "@/types/api";

const TABS = [
  { key: "", label: "Payments" },
  { key: "gateways", label: "Gateways" },
  { key: "events", label: "Messages from the gateways" },
];
const EVENTS: Record<string, string> = { PROCESSED: "Processed", IGNORED: "Not needed", FAILED: "Failed" };

function Gateway({ g }: { g: GatewayView }) {
  const when = useWhen();
  const [answer, setAnswer] = useState<GatewayCheck | null>(null);
  const check = useAction(() => api.post<GatewayCheck>(`/admin/payment-gateways/${g.provider}/check`), { onDone: setAnswer });
  return (
    <Panel
      title={
        <>
          {staffLabel(g.provider)} {g.connected && g.testMode && <Tag className="ms-2 align-middle font-normal">Test mode</Tag>}
        </>
      }
      action={
        <Button variant="outline" disabled={check.isPending} onClick={() => check.mutate()}>
          Check the connection
        </Button>
      }
    >
      <Details
        items={[
          ["Status", <Status key="status" value={g.active ? "LIVE" : g.connected ? "PENDING" : "OFF"} label={g.active ? "Takes payments" : g.connected ? "Connected, switched off in the settings" : "Not connected"} />],
          ["Currencies", g.currencies.join(", ") || "None"],
          ["Last message", g.lastEventAt ? when.dateTime(g.lastEventAt) : "None yet"],
          ["Address for messages", g.webhookUrl && <code key="url" className="text-sm break-all">{g.webhookUrl}</code>],
        ]}
      />
      {answer && (
        <Notice tone={answer.working ? "good" : "bad"} className="mt-5" title={answer.working ? "The gateway answers" : "The gateway does not accept the connection"}>
          {answer.message}
        </Notice>
      )}
    </Panel>
  );
}

function Gateways() {
  const query = useApi<GatewayView[]>("/admin/payment-gateways");
  return (
    <div className="space-y-6">
      <p className="max-w-3xl leading-7 text-slate">
        Keys belong to the server configuration and never appear here. Which gateway takes which currency is part of the settings. Hospital charges are never collected through a gateway.
      </p>
      <Loaded query={query}>
        {(all) => (
          <div className="space-y-6">
            {all.map((g) => (
              <Gateway key={g.provider} g={g} />
            ))}
          </div>
        )}
      </Loaded>
    </div>
  );
}

export function Payments() {
  const when = useWhen();
  const tab = useTab(TABS);
  const columns = usePaymentColumns();
  return (
    <>
      <PageHead title="Payments" text="The payment providers keep the card details. This platform stores only the reference, the amount and the result." />
      <TabLinks label="Parts of the payment area" tabs={TABS} current={tab} />
      {tab === "" ? (
        <ApiTable<PaymentView> key="payments" path="/agency/payments" label="Payments" filters={[{ name: "status", label: "Status", all: "Every status", options: PAYMENT_OPTIONS }]} empty="No payment matches" columns={columns} />
      ) : tab === "gateways" ? (
        <Gateways />
      ) : (
        <ApiTable<WebhookEventView>
          key="events"
          path="/admin/webhook-events"
          label="Messages from the gateways"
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
