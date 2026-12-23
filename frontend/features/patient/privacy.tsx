"use client";

import { DownloadIcon } from "lucide-react";
import { useId } from "react";
import { z } from "zod";
import { ConfirmButton, FormDialog } from "@/components/form/action-form";
import { TextareaField } from "@/components/form/fields";
import { SiteLink } from "@/components/site/site-link";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { PageHead, Panel } from "@/components/workspace/page";
import { Loaded } from "@/components/workspace/state";
import { useAction, useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useLocale, useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { api, download } from "@/lib/api";
import { joined } from "@/lib/format";
import type { ConsentType, ConsentView, DataRequestView } from "@/types/api";
import { optionalText } from "@/validations/common";
import { PatientStatus } from "./shared";

function ConsentSwitch({ consents, type, title, text }: { consents: ConsentView[]; type: ConsentType; title: string; text: string }) {
  const t = useMessages("patient").privacy;
  const id = useId();
  const active = consents.find((c) => c.type === type && c.active);
  const change = useAction((on: boolean) => (on || !active ? api.post("/patient/consents", { type }) : api.post(`/patient/consents/${active.id}/revoke`)));
  return (
    <div className="flex items-start justify-between gap-6 py-5 first:pt-0 last:pb-0">
      <div className="max-w-2xl">
        <h3 id={`${id}t`} className="font-semibold">
          {title}
        </h3>
        <p id={`${id}d`} className="mt-1 text-sm leading-6 text-slate">
          {text}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3 pt-1 text-sm">
        <span className="text-slate max-sm:sr-only">{active ? t.on : t.off}</span>
        <Switch aria-labelledby={`${id}t`} aria-describedby={`${id}d`} checked={change.isPending ? change.variables : !!active} disabled={change.isPending} onCheckedChange={(on) => change.mutate(on)} />
      </div>
    </div>
  );
}

function DataRequests() {
  const texts = useMessages("patient");
  const t = texts.privacy;
  const locale = useLocale();
  const common = useMessages("common");
  const when = useWhen();
  const query = useApi<DataRequestView[]>("/patient/data-requests");
  const copy = useAction(() => download("/patient/data-export"));
  const waiting = query.data?.some((r) => r.type === "DELETION" && r.status === "OPEN");
  return (
    <Panel title={t.data} text={t.dataText}>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={copy.isPending} onClick={() => copy.mutate()}>
          <DownloadIcon aria-hidden="true" />
          {t.export}
        </Button>
        {!waiting && (
          <FormDialog
            trigger={<Button variant="ghost">{t.delete}</Button>}
            title={t.deleteTitle}
            text={t.deleteText}
            submit={t.deleteSend}
            danger
            schema={z.object({ note: optionalText(common.errors, 1000) })}
            values={{ note: "" }}
            onSubmit={(v) => api.post("/patient/deletion-request", { note: v.note || null })}
            done={t.deleteDone}
          >
            {(form) => <TextareaField control={form.control} name="note" label={t.deleteNote} optional={common.optional} rows={3} />}
          </FormDialog>
        )}
      </div>
      {!!query.data?.length && (
        <>
          <h3 className="mt-7 mb-2 font-semibold">{t.requests}</h3>
          <ul className="divide-y divide-line border-y border-line text-sm">
            {query.data.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
                <span>
                  {joined([(t.requestTypes as Record<string, string>)[r.type] ?? r.type, when.date(r.createdAt)], locale)}
                </span>
                <PatientStatus kind="request" value={r.status} />
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

export function Privacy() {
  const t = useMessages("patient").privacy;
  const when = useWhen();
  const query = useApi<ConsentView[]>("/patient/consents");
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <div className="space-y-6">
        <Loaded query={query}>
          {(consents) => {
            const sharing = consents.filter((c) => c.type === "MEDICAL_DATA_SHARING").sort((a, b) => Number(b.active) - Number(a.active));
            const basic = (["TERMS", "PRIVACY"] as const).flatMap((type) => consents.find((c) => c.type === type && c.active) ?? []);
            return (
              <div className="space-y-6">
                <Panel title={t.sharing} text={t.sharingText}>
                  {sharing.length === 0 ? (
                    <p className="text-slate">{t.sharingNone}</p>
                  ) : (
                    <ul className="divide-y divide-line border-y border-line">
                      {sharing.map((c) => (
                        <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
                          <div>
                            <p className={c.active ? "font-medium text-navy-950" : "text-slate"}>{c.hospitalName}</p>
                            <p className="text-sm text-slate">
                              {c.revokedAt ? fill(t.revoked, { from: when.date(c.grantedAt), to: when.date(c.revokedAt) }) : fill(t.granted, { date: when.date(c.grantedAt) })}
                            </p>
                          </div>
                          {c.active && (
                            <ConfirmButton
                              trigger={
                                <Button variant="outline" size="sm" aria-label={`${t.revoke}: ${c.hospitalName}`}>
                                  {t.revoke}
                                </Button>
                              }
                              title={fill(t.revokeTitle, { name: c.hospitalName ?? "" })}
                              text={t.revokeText}
                              confirm={t.revoke}
                              danger
                              onConfirm={() => api.post(`/patient/consents/${c.id}/revoke`)}
                              done={t.revokeDone}
                            />
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
                <Panel>
                  <div className="divide-y divide-line">
                    <ConsentSwitch consents={consents} type="AI_PROCESSING" title={t.ai} text={t.aiText} />
                    <ConsentSwitch consents={consents} type="WHATSAPP" title={t.whatsapp} text={t.whatsappText} />
                  </div>
                </Panel>
                <Panel title={t.basic}>
                  <ul className="space-y-2 text-sm">
                    {basic.map((c) => (
                      <li key={c.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1">
                        <SiteLink href={c.type === "TERMS" ? "/terms" : "/privacy"} className="font-medium text-teal-700 underline underline-offset-4">
                          {t[c.type as "TERMS" | "PRIVACY"]}
                        </SiteLink>
                        <span className="text-slate">{fill(t.accepted, { date: when.date(c.grantedAt), version: c.policyVersion })}</span>
                      </li>
                    ))}
                  </ul>
                </Panel>
              </div>
            );
          }}
        </Loaded>
        <DataRequests />
      </div>
    </>
  );
}
