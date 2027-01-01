"use client";

import { VideoIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";
import type { FieldValues } from "react-hook-form";
import { ActionButton, ConfirmButton, FormDialog, ReasonDialog } from "@/components/form/action-form";
import { ChoiceField } from "@/components/form/choices";
import { CheckboxField, SelectField, TextareaField, TextField } from "@/components/form/fields";
import { Facts } from "@/components/site/section";
import { Button } from "@/components/ui/button";
import { ApiList } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { Empty } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { useNow } from "@/hooks/use-now";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { days, inr, languageName } from "@/lib/format";
import { CONSULTATION_LANGUAGES, languageOptions, staffOptions } from "@/lib/labels";
import { joinConsultation } from "@/services/consultations";
import type { AssessmentView, ConsultationView } from "@/types/api";
import { assessmentSchema, proposeSchema, rescheduleSchema } from "@/validations/staff";
import { CASE_API, type CareArea } from "./shared";
import { SlotChoices } from "./slots";

const OUTCOMES = [
  { value: "SUITABLE", label: "Suitable", hint: "The treatment fits this patient. The hospital can prepare a quotation." },
  { value: "FURTHER_TESTS_REQUIRED", label: "Further tests needed", hint: "A decision needs more results. A quotation stays provisional." },
  { value: "NOT_SUITABLE", label: "Not suitable", hint: "The treatment is not advisable. No quotation can be made." },
];

/** The free times of a doctor, or the way to publish some. */
function FreeTimes<T extends FieldValues>({ area, doctorId, ...field }: { area: CareArea; doctorId: string } & Pick<ComponentProps<typeof SlotChoices<T>>, "control" | "name" | "single">) {
  return (
    <SlotChoices
      {...field}
      path={area === "hospital" ? `/hospital/doctors/${doctorId}/slots` : "/doctor/slots"}
      none={
        <Button asChild variant="outline">
          <Link href={area === "hospital" ? `/hospital/doctors/${doctorId}` : "/doctor/availability"}>Publish times</Link>
        </Button>
      }
    />
  );
}

/** Moves a booked call. The old time becomes free again. */
function RescheduleDialog({ c, area }: { c: ConsultationView; area: CareArea }) {
  const { errors } = useMessages("common");
  return (
    <FormDialog
      wide
      trigger={<Button variant="outline">Move to another time</Button>}
      title="Move this consultation"
      text="Speak with the patient first, if you can. The patient is told the new time and your reason, and can ask for other times."
      schema={rescheduleSchema(errors)}
      values={{ slotIds: [] as string[], reason: "" }}
      onSubmit={(v) => api.post<ConsultationView>(`/${area}/consultations/${c.id}/reschedule`, { slotId: v.slotIds[0], reason: v.reason })}
      submit="Move it"
      done="The patient was informed of the new time"
    >
      {({ control }) => (
        <>
          <FreeTimes control={control} name="slotIds" area={area} doctorId={c.doctorId} single />
          <TextareaField control={control} name="reason" label="Reason" rows={2} maxLength={400} />
        </>
      )}
    </FormDialog>
  );
}

/** "again" is for a second call after the first one took place. */
export function ProposeDialog({ area, caseId, doctorId, language, again }: { area: CareArea; caseId: string; doctorId: string; language: string; again?: boolean }) {
  const { errors, optional } = useMessages("common");
  return (
    <FormDialog
      wide
      trigger={<Button variant={again ? "outline" : "default"}>{again ? "Offer another consultation" : "Offer times"}</Button>}
      title="Offer times for a video consultation"
      text="The patient chooses one of them. Two or three times on different days work well."
      schema={proposeSchema(errors)}
      values={{ slotIds: [] as string[], language: CONSULTATION_LANGUAGES.includes(language) ? language : "en", interpreterRequired: false, noteToPatient: "" }}
      onSubmit={(v) => api.post<ConsultationView>(`${CASE_API[area]}/${caseId}/propose-consultation`, { ...v, noteToPatient: v.noteToPatient || null })}
      submit="Send to the patient"
      done="The patient was informed"
    >
      {({ control }) => (
        <>
          <FreeTimes control={control} name="slotIds" area={area} doctorId={doctorId} />
          <SelectField control={control} name="language" label="Language of the consultation" options={languageOptions(CONSULTATION_LANGUAGES)} />
          <CheckboxField control={control} name="interpreterRequired" label="An interpreter joins the call" />
          <TextareaField control={control} name="noteToPatient" label="Message to the patient" optional={optional} rows={3} maxLength={600} />
        </>
      )}
    </FormDialog>
  );
}

function AssessmentDialog({ c }: { c: ConsultationView }) {
  const { errors, optional } = useMessages("common");
  const a = c.assessment;
  return (
    <FormDialog
      wide
      trigger={<Button variant={a ? "outline" : "default"}>{a ? "Change the assessment" : "Write the assessment"}</Button>}
      title={`Assessment for ${c.patientName}`}
      text="The patient reads this text. Only you as the treating doctor decide about the treatment."
      schema={assessmentSchema(errors)}
      values={{
        outcome: a?.outcome ?? "",
        clinicalSummary: a?.clinicalSummary ?? "",
        proposedPlan: a?.proposedPlan ?? "",
        requiredTests: a?.requiredTests ?? "",
        followUpInstructions: a?.followUpInstructions ?? "",
        estimatedStayDays: a?.estimatedStayDays == null ? "" : String(a.estimatedStayDays),
        estimatedRecoveryDays: a?.estimatedRecoveryDays == null ? "" : String(a.estimatedRecoveryDays),
        tourismClearance: a?.tourismClearance ?? false,
      }}
      onSubmit={(v) => api.post<ConsultationView>(`/doctor/consultations/${c.id}/assessment`, { ...v, requiredTests: v.requiredTests || null, followUpInstructions: v.followUpInstructions || null })}
      submit="Save and send"
      done="The patient and the hospital were informed"
    >
      {({ control }) => (
        <>
          <ChoiceField control={control} name="outcome" label="Your result" options={OUTCOMES} />
          <TextareaField control={control} name="clinicalSummary" label="Findings" rows={5} maxLength={6000} />
          <TextareaField control={control} name="proposedPlan" label="Proposed plan" rows={5} maxLength={6000} />
          <TextareaField control={control} name="requiredTests" label="Tests that are needed" optional={optional} rows={3} maxLength={3000} />
          <TextareaField control={control} name="followUpInstructions" label="Instructions for the patient" optional={optional} rows={3} maxLength={3000} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField control={control} name="estimatedStayDays" inputMode="numeric" label="Hospital stay in days" />
            <TextField control={control} name="estimatedRecoveryDays" inputMode="numeric" label="Recovery in days after discharge" />
          </div>
          <CheckboxField control={control} name="tourismClearance" label="No objection to a tour after the treatment" hint="Only then can the patient ask the agency for one." />
        </>
      )}
    </FormDialog>
  );
}

function Assessment({ a }: { a: AssessmentView }) {
  const text = (label: string, value: string | null) =>
    value && (
      <div key={label}>
        <dt className="text-sm text-slate">{label}</dt>
        <dd className="mt-1 leading-6 whitespace-pre-line">{value}</dd>
      </div>
    );
  return (
    <div className="mt-5 border-t border-line pt-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-semibold">Assessment</h4>
        <Status value={a.outcome} />
      </div>
      <dl className="grid gap-x-10 gap-y-4 md:grid-cols-2">
        {text("Findings", a.clinicalSummary)}
        {text("Proposed plan", a.proposedPlan)}
        {text("Tests that are needed", a.requiredTests)}
        {text("Instructions for the patient", a.followUpInstructions)}
        {a.estimatedStayDays != null && text("Hospital stay", days(a.estimatedStayDays))}
        {a.estimatedRecoveryDays != null && text("Recovery after discharge", days(a.estimatedRecoveryDays))}
      </dl>
      <p className="mt-4 text-sm text-slate">{a.tourismClearance ? "No objection to a tour after the treatment." : "Tours are not cleared."}</p>
    </div>
  );
}

function DoctorActions({ c }: { c: ConsultationView }) {
  const when = useWhen();
  const now = useNow();
  const path = `/doctor/consultations/${c.id}`;
  const booked = c.status === "SCHEDULED";
  const running = c.status === "IN_PROGRESS";
  const missed = (booked || running) && !!c.scheduledStart && now > Date.parse(c.scheduledStart) + 10 * 60_000;
  const call = async () => {
    await joinConsultation(c.id);
    if (booked) await api.post(`${path}/start`);
  };
  return (
    <>
      {(booked || running) &&
        (c.joinable ? (
          <ActionButton run={call}>
            <VideoIcon aria-hidden="true" />
            Open the video call
          </ActionButton>
        ) : (
          booked && c.joinableFrom && now < Date.parse(c.joinableFrom) && <p className="self-center text-sm text-slate">The video call opens on {when.dateTime(c.joinableFrom)}.</p>
        ))}
      {(running || c.status === "COMPLETED") && <AssessmentDialog c={c} />}
      {running && (
        <ActionButton variant="outline" run={() => api.post(`${path}/complete`)} done="The consultation is finished">
          Finish, write later
        </ActionButton>
      )}
      {missed && (
        <ConfirmButton
          trigger={<Button variant="ghost">The patient did not come</Button>}
          title="Mark the patient as absent?"
          text="The agency is informed and new times can be offered."
          confirm="Mark as absent"
          onConfirm={() => api.post(`${path}/no-show`)}
          done="The agency was informed"
        />
      )}
    </>
  );
}

export function ConsultationCard({ c, area, inCase }: { c: ConsultationView; area: CareArea; inCase?: boolean }) {
  const when = useWhen();
  const open = c.status === "PROPOSED" || c.status === "SCHEDULED";
  return (
    <article className="sheet rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h3 className="font-heading text-xl leading-snug font-medium">
            {c.scheduledStart ? `${when.longDate(c.scheduledStart)}, ${when.time(c.scheduledStart)} – ${when.time(c.scheduledEnd)}` : c.status === "PROPOSED" ? "The patient is choosing a time" : "No time was booked"}
          </h3>
          <p className="mt-1.5 text-sm leading-6 text-slate">{[!inCase && c.patientName, !inCase && `${c.treatmentName}, ${c.reference}`, area === "hospital" && c.doctorName].filter(Boolean).join(" · ")}</p>
        </div>
        <Status value={c.status} label={c.status === "PROPOSED" ? "Times offered" : undefined} />
      </div>
      <Facts
        className="mt-4"
        items={[
          ["Language", `${languageName(c.language)}${c.interpreterRequired ? ", with an interpreter" : ""}`],
          ["Fee", inr(c.feeInr)],
          ...(c.status === "PROPOSED" ? ([["Offered times", c.offeredSlots.map((s) => when.dateTime(s.startsAt)).join(", ")]] as [string, string][]) : []),
          ...(c.noteToPatient ? ([["Message to the patient", c.noteToPatient]] as [string, string][]) : []),
          ...(c.cancelReason ? ([["Reason for the cancellation", c.cancelReason]] as [string, string][]) : []),
        ]}
      />
      {c.assessment && <Assessment a={c.assessment} />}
      <div className="mt-5 flex flex-wrap gap-2 empty:hidden">
        {area === "doctor" && <DoctorActions c={c} />}
        {!inCase && (
          <Button asChild variant="outline">
            <Link href={`/${area}/cases/${c.caseId}`}>Open the case</Link>
          </Button>
        )}
        {c.status === "SCHEDULED" && <RescheduleDialog c={c} area={area} />}
        {open && (
          <ReasonDialog
            trigger={<Button variant="ghost">Cancel the consultation</Button>}
            title="Cancel this consultation?"
            text="The patient reads your reason. Offer new times afterwards, if the patient still needs them."
            label="Reason"
            submit="Cancel it"
            danger
            onSubmit={(reason) => api.post(`/consultations/${c.id}/cancel`, { reason })}
            done="The patient was informed"
          />
        )}
      </div>
    </article>
  );
}

export function ConsultationList({ area }: { area: CareArea }) {
  const when = useWhen();
  return (
    <>
      <PageHead title="Consultations" text={`Video calls with patients. All times are in your time zone, ${when.zone()}.`} />
      <ApiList<ConsultationView>
        path={`/${area}/consultations`}
        size={10}
        filters={[
          { name: "upcoming", label: "Show", all: "All consultations", options: [{ value: "true", label: "Only upcoming ones" }] },
          { name: "status", label: "Status", all: "Every status", options: staffOptions(["PROPOSED", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"]) },
        ]}
      >
        {(rows) =>
          rows.length === 0 ? (
            <Empty title="No consultation matches" />
          ) : (
            <div className="space-y-5">
              {rows.map((c) => (
                <ConsultationCard key={c.id} c={c} area={area} />
              ))}
            </div>
          )
        }
      </ApiList>
    </>
  );
}
