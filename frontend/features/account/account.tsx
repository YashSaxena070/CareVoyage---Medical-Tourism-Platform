"use client";

import { MonitorIcon, SmartphoneIcon } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { ActionButton, ActionForm, ConfirmButton, FormDialog } from "@/components/form/action-form";
import { PasswordField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { PageHead, Panel } from "@/components/workspace/page";
import { endVisit, useAccount, useReloadAccount } from "@/components/workspace/session";
import { Loaded } from "@/components/workspace/state";
import { SwitchRow } from "@/components/workspace/switch-row";
import { MfaSetup } from "@/features/auth/mfa-setup";
import { useAction, useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { api } from "@/lib/api";
import type { EmailChoices, NotificationTopic, SessionView } from "@/types/api";
import { changePasswordSchema } from "@/validations/auth";
import { text } from "@/validations/common";

function Password() {
  const t = useMessages("workspace").account;
  const auth = useMessages("auth");
  const common = useMessages("common");
  return (
    <Panel title={t.passwordTitle} text={t.passwordText}>
      <ActionForm
        schema={changePasswordSchema(common.errors, auth)}
        values={{ currentPassword: "", newPassword: "" }}
        onSubmit={(v) => api.post("/auth/change-password", v)}
        onDone={() => void endVisit()}
        submit={t.change}
        className="max-w-md"
      >
        {({ control }) => (
          <>
            <PasswordField control={control} name="currentPassword" label={t.current} autoComplete="current-password" showLabel={auth.signIn.showPassword} hideLabel={auth.signIn.hidePassword} />
            <PasswordField control={control} name="newPassword" label={t.next} hint={auth.register.passwordHint} autoComplete="new-password" showLabel={auth.signIn.showPassword} hideLabel={auth.signIn.hidePassword} />
          </>
        )}
      </ActionForm>
    </Panel>
  );
}

function SecondStep() {
  const t = useMessages("workspace").account;
  const auth = useMessages("auth");
  const common = useMessages("common");
  const account = useAccount();
  const reload = useReloadAccount();
  const [setup, setSetup] = useState(false);
  return (
    <Panel title={t.mfaTitle} text={account.mfaEnabled ? t.mfaOn : t.mfaOff}>
      {account.mfaEnabled && account.mfaMandatory ? (
        <p className="max-w-prose text-sm leading-6 text-slate">{t.mfaMandatory}</p>
      ) : account.mfaEnabled ? (
        <FormDialog
          trigger={<Button variant="outline">{t.mfaStop}</Button>}
          title={t.mfaStopTitle}
          text={t.mfaStopText}
          submit={t.mfaStop}
          danger
          schema={z.object({ password: z.string().min(1, common.errors.required).max(128), code: text(common.errors, 20) })}
          values={{ password: "", code: "" }}
          onSubmit={(v) => api.post("/auth/mfa/disable", v)}
          onDone={() => void reload()}
          done={t.mfaStopped}
        >
          {({ control }) => (
            <>
              <PasswordField control={control} name="password" label={t.current} autoComplete="current-password" showLabel={auth.signIn.showPassword} hideLabel={auth.signIn.hidePassword} />
              <TextField control={control} name="code" label={t.code} dir="ltr" autoComplete="one-time-code" />
            </>
          )}
        </FormDialog>
      ) : setup ? (
        <div className="max-w-md">
          <MfaSetup
            post={api.post}
            onDone={() => {
              setSetup(false);
              void reload();
            }}
          />
        </div>
      ) : (
        <Button variant="outline" onClick={() => setSetup(true)}>
          {t.mfaStart}
        </Button>
      )}
    </Panel>
  );
}

const BROWSERS: [RegExp, string][] = [[/Edg/, "Edge"], [/OPR/, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]];
const SYSTEMS: [RegExp, string][] = [[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/Mac OS/, "macOS"], [/Linux/, "Linux"]];
const find = (list: [RegExp, string][], agent: string) => list.find(([pattern]) => pattern.test(agent))?.[1];

function Sessions() {
  const t = useMessages("workspace").account;
  const when = useWhen();
  const query = useApi<SessionView[]>("/auth/sessions");
  const device = (agent: string | null) => {
    const [browser, system] = [find(BROWSERS, agent ?? ""), find(SYSTEMS, agent ?? "")];
    return browser && system ? fill(t.device, { browser, system }) : (browser ?? system ?? t.unknownDevice);
  };
  return (
    <Panel
      title={t.sessionsTitle}
      text={t.sessionsText}
      action={
        <ConfirmButton
          trigger={
            <Button variant="outline" size="sm">
              {t.endAll}
            </Button>
          }
          title={t.endAllTitle}
          text={t.endAllText}
          confirm={t.endAll}
          onConfirm={() => api.post("/auth/logout-all")}
          onDone={() => void endVisit()}
        />
      }
    >
      <Loaded query={query}>
        {(sessions) => (
          <ul className="-my-3 divide-y divide-line">
            {[...sessions]
              .sort((a, b) => Number(b.current) - Number(a.current) || b.signedInAt.localeCompare(a.signedInAt))
              .map((s) => {
                const phone = /iPhone|iPad|Android/.test(s.userAgent ?? "");
                const Icon = phone ? SmartphoneIcon : MonitorIcon;
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
                    <Icon className="size-5 shrink-0 text-brand-600" aria-hidden="true" />
                    <div className="min-w-48 flex-1">
                      <p className="font-medium text-ink-950">{device(s.userAgent)}</p>
                      <p className="text-sm text-slate">
                        {s.current ? t.thisDevice : fill(t.signedIn, { date: when.dateTime(s.signedInAt) })}
                        {s.ipAddress && (
                          <>
                            {" · "}
                            <span dir="ltr">{s.ipAddress}</span>
                          </>
                        )}
                      </p>
                    </div>
                    {!s.current && (
                      <ActionButton variant="ghost" size="sm" run={() => api.delete(`/auth/sessions/${s.id}`)} done={t.ended}>
                        {t.end}
                      </ActionButton>
                    )}
                  </li>
                );
              })}
          </ul>
        )}
      </Loaded>
    </Panel>
  );
}

/** Messages about the account and the safety of the patient are always sent. */
function Emails() {
  const t = useMessages("workspace").account;
  const query = useApi<EmailChoices>("/notifications/email-choices");
  const save = useAction((emailOff: NotificationTopic[]) => api.put<EmailChoices>("/notifications/email-choices", { emailOff }), { done: t.emailsSaved });
  return (
    <div id="emails" className="scroll-mt-24">
      <Panel title={t.emailsTitle} text={t.emailsText}>
        <Loaded query={query}>
          {({ topics, emailOff }) => {
            const off = save.isPending ? save.variables : emailOff;
            return (
              <div className="divide-y divide-line">
                {topics.map((topic) => (
                  <SwitchRow
                    key={topic}
                    title={t.topics[topic as keyof typeof t.topics]}
                    on={!off.includes(topic)}
                    disabled={save.isPending}
                    onChange={(on) => save.mutate(on ? emailOff.filter((x) => x !== topic) : [...emailOff, topic])}
                  />
                ))}
              </div>
            );
          }}
        </Loaded>
      </Panel>
    </div>
  );
}

export function Account() {
  const t = useMessages("workspace").account;
  const account = useAccount();
  return (
    <>
      <PageHead title={t.title} text={account.email} />
      <div className="max-w-4xl space-y-6">
        <Password />
        <SecondStep />
        <Emails />
        <Sessions />
      </div>
    </>
  );
}
