"use client";

import { ActionButton, FormDialog } from "@/components/form/action-form";
import { TextareaField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { ApiTable, DataTable, RowActions, Stacked } from "@/components/workspace/data-table";
import { PageHead, Panel, Section } from "@/components/workspace/page";
import { Loaded } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { TabLinks, useTab } from "@/components/workspace/tab-links";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { currencyName, days, inr, money, rateText, words } from "@/lib/format";
import { staffLabel, staffOptions } from "@/lib/labels";
import type { DeliveryStatus, DeliveryView, IntegrationState, IntegrationView, RateView, SettingView } from "@/types/api";
import { settingSchema } from "@/validations/admin";

const TABS = [
  { key: "", label: "Values" },
  { key: "connections", label: "Connections" },
  { key: "rates", label: "Exchange rates" },
  { key: "deliveries", label: "Sent messages" },
];

const GROUPS: { prefix: string; title: string; text: string }[] = [
  { prefix: "agency.", title: "Agency", text: "Printed on invoices and shown on the contact page." },
  { prefix: "pricing.", title: "Fees and tax", text: "New estimates and new invoices use these values. Existing invoices keep theirs." },
  { prefix: "payments.", title: "Payment gateways", text: "Which gateway takes which currency. The connections themselves are checked under Payments." },
  { prefix: "journey.", title: "Journey of a patient", text: "How long each step may take. Patients who wait longer are marked for their coordinator. 0 switches the mark off." },
  { prefix: "coordinator.", title: "Coordinators", text: "How new patients find their contact person." },
  { prefix: "consultation.", title: "Consultations", text: "Rules for video calls." },
  { prefix: "retention.", title: "Storage time of documents", text: "After this time the files are deleted for good. Ask your legal adviser before you change it." },
  { prefix: "policy.", title: "Policies", text: "Raise the version when you change the terms or the privacy policy." },
];

function shown(s: SettingView) {
  if (s.valueType === "BOOLEAN") return s.value === "true" ? "On" : "Off";
  if (s.key.startsWith("journey.days.")) return s.value === "0" ? "No limit" : days(Number(s.value));
  if (s.key.endsWith("_inr")) return inr(Number(s.value));
  if (s.key.endsWith("_percent")) return `${s.value}%`;
  if (s.key.endsWith("_months")) return `${s.value} months`;
  if (s.key.endsWith("_minutes")) return `${s.value} minutes`;
  return s.value;
}

function Change({ setting: s }: { setting: SettingView }) {
  const { errors } = useMessages("common");
  const save = (value: string) => api.put<SettingView>(`/admin/settings/${s.key}`, { value });
  if (s.valueType === "BOOLEAN") {
    return (
      <ActionButton variant="outline" size="sm" run={() => save(s.value === "true" ? "false" : "true")} done="The setting was saved">
        {s.value === "true" ? "Switch off" : "Switch on"}
      </ActionButton>
    );
  }
  const number = s.valueType === "NUMBER";
  return (
    <FormDialog
      trigger={
        <Button variant="outline" size="sm" aria-label={`Change: ${s.description}`}>
          Change
        </Button>
      }
      title="Change a value"
      text={s.description}
      schema={settingSchema(errors, number)}
      values={{ value: s.value }}
      onSubmit={(v) => save(v.value)}
      submit="Save"
      done="The setting was saved"
    >
      {({ control }) =>
        s.key === "agency.address" ? (
          <TextareaField control={control} name="value" label="Value" rows={3} maxLength={500} />
        ) : (
          <TextField control={control} name="value" label="Value" inputMode={number ? "decimal" : undefined} maxLength={number ? 20 : 500} />
        )
      }
    </FormDialog>
  );
}

function Values() {
  const when = useWhen();
  const query = useApi<SettingView[]>("/admin/settings");
  return (
    <Loaded query={query}>
      {(settings) => (
        <div className="space-y-6">
          {GROUPS.map((g) => {
            const own = settings.filter((s) => s.key.startsWith(g.prefix));
            if (own.length === 0) return null;
            return (
              <Panel key={g.prefix} title={g.title} text={g.text} flush>
                <ul className="divide-y divide-line">
                  {own.map((s) => (
                    <li key={s.key} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 sm:px-6">
                      <div className="min-w-0 sm:max-w-[60%]">
                        <p className="font-semibold break-words text-ink-950">{shown(s)}</p>
                        <p className="mt-0.5 text-sm leading-6 text-slate">{s.description}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <p className="hidden text-sm text-slate sm:block">Changed {when.date(s.updatedAt)}</p>
                        <Change setting={s} />
                      </div>
                    </li>
                  ))}
                </ul>
              </Panel>
            );
          })}
        </div>
      )}
    </Loaded>
  );
}

const CONNECTION: Record<IntegrationState, string> = { LIVE: "Connected", TEST_MODE: "Test mode", OFF: "Switched off", UNREACHABLE: "Does not answer" };

function Connections() {
  const query = useApi<IntegrationView[]>("/admin/integrations");
  return (
    <Section title="Connections to other services" text="Keys and addresses are part of the server configuration. They never appear here. Test mode means that nothing leaves this computer.">
      <Loaded query={query}>
        {(all) => (
          <DataTable
            label="Connections"
            rows={all}
            rowKey={(i) => i.name}
            columns={[
              { head: "Service", cell: (i) => <Stacked main={<span className="font-semibold text-ink-950">{i.name}</span>} sub={i.purpose} /> },
              { head: "Status", cell: (i) => <Status value={i.state} label={CONNECTION[i.state]} />, className: "whitespace-nowrap" },
              { head: "Detail", cell: (i) => i.detail ?? "–" },
            ]}
          />
        )}
      </Loaded>
    </Section>
  );
}

function Rates() {
  const when = useWhen();
  const query = useApi<RateView[]>("/public/currencies");
  return (
    <Section
      title="Exchange rates"
      text="All amounts are stored in rupees. Converted amounts are estimates, and every quotation keeps the rate, its provider and its time."
      action={
        <ActionButton variant="outline" run={() => api.post<RateView[]>("/admin/exchange-rates/refresh")} done="The exchange rates were loaded again">
          Load new rates
        </ActionButton>
      }
    >
      <Loaded query={query}>
        {(rates) => (
          <DataTable
            label="Exchange rates"
            rows={rates.filter((r) => r.currency !== "INR")}
            rowKey={(r) => r.currency}
            columns={[
              { head: "Currency", cell: (r) => <Stacked main={<span className="font-semibold text-ink-950">{currencyName(r.currency)}</span>} sub={r.currency} /> },
              { head: "Rate", cell: (r) => <Stacked main={rateText(r.currency, r.rate)} sub={`${inr(100_000)} = ${money(Number((100_000 * r.rate).toFixed(2)), r.currency)}`} /> },
              { head: "Provider", cell: (r) => <Stacked main={r.provider} sub={<Status value={r.live ? "LIVE" : "PENDING"} label={r.live ? "Up to date" : "Built-in value"} />} /> },
              { head: "Loaded", cell: (r) => when.dateTime(r.fetchedAt) },
            ]}
          />
        )}
      </Loaded>
    </Section>
  );
}

const DELIVERY: DeliveryStatus[] = ["QUEUED", "SENT", "DELIVERED", "FAILED", "SKIPPED"];

function Deliveries() {
  const when = useWhen();
  return (
    <Section title="Sent messages" text="Notifications in the app, by email and by WhatsApp. One-time codes are erased after sending.">
      <ApiTable<DeliveryView>
        path="/admin/notification-deliveries"
        label="Sent messages"
        filters={[{ name: "status", label: "Status", all: "Every status", options: staffOptions(DELIVERY) }]}
        size={25}
        empty="No message matches"
        columns={[
          { head: "Message", cell: (d) => <Stacked main={<span className="font-medium text-ink-950">{d.title}</span>} sub={words(d.type)} />, className: "md:min-w-64" },
          { head: "Way", cell: (d) => <Stacked main={staffLabel(d.channel)} sub={d.recipient} /> },
          { head: "Status", cell: (d) => <Stacked main={<Status value={d.status} />} sub={d.error ?? (d.attempts > 1 && `${d.attempts} attempts`)} /> },
          { head: "Time", cell: (d) => when.dateTime(d.sentAt ?? d.createdAt), className: "whitespace-nowrap" },
          {
            head: "Action",
            end: true,
            cell: (d) =>
              d.repeatable ? (
                <RowActions>
                  <ActionButton variant="outline" size="sm" aria-label={`Send again: ${d.title}`} run={() => api.post(`/admin/notification-deliveries/${d.id}/send-again`)} done="The message is on its way again">
                    Send again
                  </ActionButton>
                </RowActions>
              ) : (
                "–"
              ),
          },
        ]}
      />
    </Section>
  );
}

export function Settings() {
  const tab = useTab(TABS);
  return (
    <>
      <PageHead title="Settings" text="Values that change without a new version of the software. Every change is part of the audit trail." />
      <TabLinks label="Parts of the settings" tabs={TABS} current={tab} />
      {tab === "" && <Values />}
      {tab === "connections" && <Connections />}
      {tab === "rates" && <Rates />}
      {tab === "deliveries" && <Deliveries />}
    </>
  );
}
