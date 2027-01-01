"use client";

import { CalendarPlusIcon, VideoIcon } from "lucide-react";
import type { ReactNode } from "react";
import { z } from "zod";
import { ActionForm, ReasonDialog } from "@/components/form/action-form";
import { ChoiceField } from "@/components/form/choices";
import { SiteLink } from "@/components/site/site-link";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { MonthCalendar, type MonthEntry } from "@/components/workspace/month";
import { Notice, PageHead, Panel } from "@/components/workspace/page";
import { Empty, Loaded } from "@/components/workspace/state";
import { useAction, useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useLocale, useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { api } from "@/lib/api";
import { days, languageName, money } from "@/lib/format";
import { saveToCalendar } from "@/services/calendar";
import { joinConsultation } from "@/services/consultations";
import type { AssessmentView, ConsultationView } from "@/types/api";
import { PatientStatus, useTreatmentName } from "./shared";

/** Tells the hospital which times suit better. A time that is booked already becomes free. */
function OtherTimes({ consultation: c }: { consultation: ConsultationView }) {
  const t = useMessages("patient").consultations;
  const common = useMessages("common");
  const booked = c.status === "SCHEDULED";
  return (
    <ReasonDialog
      trigger={<Button variant="ghost">{booked ? t.move : t.otherTimes}</Button>}
      title={t.otherTitle}
      text={booked ? t.moveText : t.otherText}
      label={t.otherLabel}
      submit={common.send}
      onSubmit={(reason) => api.post(`/patient/consultations/${c.id}/other-times`, { reason })}
      done={t.otherDone}
    />
  );
}

function SlotChoice({ consultation: c }: { consultation: ConsultationView }) {
  const t = useMessages("patient").consultations;
  const common = useMessages("common");
  const when = useWhen();
  return (
    <ActionForm
      schema={z.object({ slotId: z.string().min(1, common.errors.required) })}
      values={{ slotId: "" }}
      onSubmit={(v) => api.post(`/patient/consultations/${c.id}/select-slot`, v)}
      submit={t.book}
      done={t.booked}
      extra={<OtherTimes consultation={c} />}
    >
      {(form) => (
        <ChoiceField
          control={form.control}
          name="slotId"
          label={t.choose}
          className="sm:grid-cols-2"
          options={c.offeredSlots.filter((s) => s.status === "OFFERED").map((s) => ({ value: s.id, label: when.longDate(s.startsAt), hint: `${when.time(s.startsAt)} – ${when.time(s.endsAt)}` }))}
        />
      )}
    </ActionForm>
  );
}

function JoinButton({ id }: { id: string }) {
  const t = useMessages("patient").consultations;
  const join = useAction(() => joinConsultation(id));
  return (
    <Button size="lg" disabled={join.isPending} onClick={() => join.mutate()}>
      {join.isPending ? <Spinner /> : <VideoIcon aria-hidden="true" />}
      {t.join}
    </Button>
  );
}

/** The words come from the doctor. Only the headings are ours. */
function Assessment({ assessment: a, doctor }: { assessment: AssessmentView; doctor: string }) {
  const texts = useMessages("patient").consultations;
  const sheet = useMessages("workspace").sheet;
  const locale = useLocale();
  const parts: [string, string | null][] = [
    [texts.findings, a.clinicalSummary],
    [texts.plan, a.proposedPlan],
    [texts.tests, a.requiredTests],
    [texts.instructions, a.followUpInstructions],
  ];
  const facts: [string, ReactNode][] = [];
  if (a.estimatedStayDays) facts.push([sheet.stay, days(a.estimatedStayDays, locale)]);
  if (a.estimatedRecoveryDays) facts.push([sheet.recovery, days(a.estimatedRecoveryDays, locale)]);
  return (
    <div className="mt-6 border-t border-line pt-6">
      <h3 className="font-semibold">{fill(texts.assessment, { doctor })}</h3>
      <p className="mt-1.5 leading-7">{texts.outcome[a.outcome]}</p>
      <dl className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
        {parts.map(
          ([label, text]) =>
            text && (
              <div key={label}>
                <dt className="text-sm text-slate">{label}</dt>
                <dd lang="en" className="mt-1 leading-7 whitespace-pre-line">
                  {text}
                </dd>
              </div>
            ),
        )}
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-slate">{label}</dt>
            <dd className="mt-1 leading-7">{value}</dd>
          </div>
        ))}
      </dl>
      {a.tourismClearance && <p className="mt-4 text-sm text-slate">{texts.tour}</p>}
    </div>
  );
}

function Consultation({ consultation: c }: { consultation: ConsultationView }) {
  const t = useMessages("patient").consultations;
  const common = useMessages("common");
  const locale = useLocale();
  const when = useWhen();
  const treatment = useTreatmentName();
  const event = useMessages("patient").stages.DOCTOR_CONSULTATION.title;
  const booked = c.status === "SCHEDULED" || c.status === "IN_PROGRESS";
  const { scheduledStart: start, scheduledEnd: end } = c;
  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <div>
          <h2 className="font-heading text-xl font-medium text-ink-950">{treatment(c.treatmentSlug, c.treatmentName)}</h2>
          <p className="mt-1 text-sm leading-6 text-slate">
            {c.doctorName} ·{" "}
            <SiteLink href={`/hospitals/${c.hospitalSlug}`} target="_blank" className="hover:text-brand-700 hover:underline">
              {c.hospitalName}
            </SiteLink>
          </p>
        </div>
        <PatientStatus kind="consultation" value={c.status} />
      </div>

      {c.scheduledStart && c.status !== "PROPOSED" && (
        <p className="mt-5">
          <span className="block font-heading text-2xl font-medium text-ink-950">{when.longDate(c.scheduledStart)}</span>
          <span className="mt-1 block text-slate">
            {when.time(c.scheduledStart)} – {when.time(c.scheduledEnd)} ({when.zone(c.scheduledStart)})
          </span>
        </p>
      )}
      <p className="mt-4 text-sm leading-6 text-slate">
        {t.language}: {languageName(c.language, locale)}
        {c.interpreterRequired && ` (${t.interpreter})`}
        {c.feeInr > 0 && ` · ${t.fee}: ${money(c.feeInr, "INR", locale)}`}
      </p>
      {c.noteToPatient && c.status !== "COMPLETED" && (
        <Notice title={t.note} className="mt-5">
          <p lang="en" className="whitespace-pre-line">
            {c.noteToPatient}
          </p>
        </Notice>
      )}
      {c.status === "CANCELLED" && c.cancelReason && (
        <p dir="auto" className="mt-4 text-sm leading-6">
          {t.cancelReason}: {c.cancelReason}
        </p>
      )}

      {c.status === "PROPOSED" && (
        <div className="mt-6 border-t border-line pt-6">
          <SlotChoice consultation={c} />
        </div>
      )}
      {booked && (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line pt-6">
          {c.joinable ? <JoinButton id={c.id} /> : c.joinableFrom && <p className="text-sm">{fill(t.joinFrom, { time: when.dateTime(c.joinableFrom) })}</p>}
          {c.status === "SCHEDULED" && start && end && (
            <Button variant="outline" onClick={() => saveToCalendar({ id: c.id, start, end, title: `CareVoyage: ${event}`, url: location.href })}>
              <CalendarPlusIcon aria-hidden="true" />
              {t.calendar}
            </Button>
          )}
          {c.status === "SCHEDULED" && <OtherTimes consultation={c} />}
          {c.status === "SCHEDULED" && (
            <ReasonDialog
              trigger={<Button variant="ghost">{t.cancel}</Button>}
              title={t.cancelTitle}
              text={t.cancelText}
              label={t.cancelReason}
              submit={t.cancel}
              danger
              onSubmit={(reason) => api.post(`/consultations/${c.id}/cancel`, { reason })}
              done={t.cancelDone}
            />
          )}
          <p className="basis-full text-sm text-slate">
            {t.joinTip} {common.footer.emergency}
          </p>
        </div>
      )}
      {c.assessment && <Assessment assessment={c.assessment} doctor={c.doctorName} />}
    </Panel>
  );
}

const ORDER: ConsultationView["status"][] = ["IN_PROGRESS", "PROPOSED", "SCHEDULED", "COMPLETED", "NO_SHOW", "CANCELLED"];

/** Booked times, or the times the patient can choose from. Cancelled ones would only confuse. */
const entries = (c: ConsultationView, name: string, time: (at: string) => string): MonthEntry[] =>
  c.status === "PROPOSED"
    ? c.offeredSlots.filter((s) => s.status === "OFFERED").map((s) => ({ at: s.startsAt, label: `${name}, ${time(s.startsAt)}`, target: c.id, open: true }))
    : c.scheduledStart && c.status !== "CANCELLED"
      ? [{ at: c.scheduledStart, label: `${name}, ${time(c.scheduledStart)}`, target: c.id }]
      : [];

export function Consultations() {
  const t = useMessages("patient").consultations;
  const when = useWhen();
  const treatment = useTreatmentName();
  // The button for the video call appears by itself when its time has come
  const query = useApi<ConsultationView[]>("/patient/consultations", { refresh: 60_000 });
  return (
    <>
      <PageHead title={t.title} text={fill(t.text, { zone: when.zone() })} />
      <Loaded query={query}>
        {(list) =>
          list.length === 0 ? (
            <Empty title={t.none} text={t.noneText} />
          ) : (
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="space-y-6">
                {[...list]
                  .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))
                  .map((c) => (
                    <div key={c.id} id={c.id} className="scroll-mt-24">
                      <Consultation consultation={c} />
                    </div>
                  ))}
              </div>
              <Panel title={t.month} className="h-fit max-xl:order-first max-xl:max-w-md">
                <MonthCalendar entries={list.flatMap((c) => entries(c, treatment(c.treatmentSlug, c.treatmentName), when.time))} />
              </Panel>
            </div>
          )
        }
      </Loaded>
    </>
  );
}
