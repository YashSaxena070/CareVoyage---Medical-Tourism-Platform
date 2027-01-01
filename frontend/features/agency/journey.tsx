"use client";

import { FormDialog } from "@/components/form/action-form";
import { SelectField, TextareaField, TextField } from "@/components/form/fields";
import { Facts } from "@/components/site/section";
import { Tag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { Journey } from "@/components/workspace/journey";
import { Notice, Panel } from "@/components/workspace/page";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import type { JourneyDetail, JourneyStatus } from "@/types/api";
import { journeySchema } from "@/validations/agency";
import { JOURNEY, JourneyState, STAGE_OPTIONS, STAGES } from "./shared";

function JourneyDialog({ patientId, detail: { journey: j, allowedStages, datesFromTravelPlan } }: { patientId: string; detail: JourneyDetail }) {
  const { errors, optional } = useMessages("common");
  const states: JourneyStatus[] = [...(j.status === "PENDING" ? (["PENDING"] as const) : []), "IN_PROGRESS", "ON_HOLD", "CANCELLED"];
  return (
    <FormDialog
      wide
      trigger={<Button variant="outline">Change</Button>}
      title={`Journey ${j.caseId}`}
      text="The patient sees the new step and is informed. The reason stays inside the agency."
      schema={journeySchema(errors)}
      values={{
        stage: j.currentStage,
        status: states.includes(j.status) ? j.status : "IN_PROGRESS",
        expectedArrivalDate: j.expectedArrivalDate ?? "",
        expectedDepartureDate: j.expectedDepartureDate ?? "",
        reason: "",
      }}
      onSubmit={(v) => api.put<JourneyDetail>(`/agency/patients/${patientId}/journey`, v)}
      submit="Save"
      done="The journey was updated"
    >
      {({ control }) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            control={control}
            name="stage"
            label="Step"
            hint="Consultation, admission, treatment and discharge are set by the doctor and the hospital."
            options={STAGE_OPTIONS.filter((o) => o.value === j.currentStage || allowedStages.includes(o.value))}
          />
          <SelectField control={control} name="status" label="Status" hint="The last step ends the journey, whatever the status is." options={states.map((value) => ({ value, label: JOURNEY[value] }))} />
          {datesFromTravelPlan ? (
            <p className="text-sm leading-6 text-slate sm:col-span-2">The dates of arrival and departure come from the travel plan.</p>
          ) : (
            <>
              <TextField control={control} name="expectedArrivalDate" type="date" label="Expected arrival" optional={optional} />
              <TextField control={control} name="expectedDepartureDate" type="date" label="Expected departure" optional={optional} />
            </>
          )}
          <TextareaField control={control} name="reason" label="Reason" hint="It is kept in the history." className="sm:col-span-2" rows={3} maxLength={300} />
        </div>
      )}
    </FormDialog>
  );
}

export function JourneyPanel({ patientId, detail }: { patientId: string; detail: JourneyDetail }) {
  const when = useWhen();
  const j = detail.journey;
  return (
    <Panel title="Journey" action={<JourneyDialog patientId={patientId} detail={detail} />}>
      <Facts
        items={[
          ["Case number", j.caseId],
          ["Status", <JourneyState key="status" status={j.status} />],
          ["At this step since", when.date(j.stageSince)],
          ...(j.expectedArrivalDate ? ([["Arrival", when.date(j.expectedArrivalDate)]] as [string, string][]) : []),
          ...(j.expectedDepartureDate ? ([["Departure", when.date(j.expectedDepartureDate)]] as [string, string][]) : []),
          ...(j.completionDate ? ([["Finished", when.date(j.completionDate)]] as [string, string][]) : []),
        ]}
      />
      {detail.late && (
        <Notice tone="warn" className="mt-5">
          This step takes longer than planned.
        </Notice>
      )}
      <div className="mt-6">
        <Journey journey={j} labels={STAGES} />
      </div>
    </Panel>
  );
}

/** Every change of the journey. Without a name, the platform moved it after an event such as a payment. */
export function JourneyHistory({ history }: { history: JourneyDetail["history"] }) {
  const when = useWhen();
  return (
    <Panel title="Steps of the journey" text="Who moved the case, when and why">
      <ul className="divide-y divide-line">
        {history.map((h, i) => (
          <li key={i} className="py-3 first:pt-0 last:pb-0">
            <p className="text-sm font-medium text-ink-950">
              {STAGES[h.newStage].title}
              {h.status !== "IN_PROGRESS" && <Tag className="ms-2">{JOURNEY[h.status]}</Tag>}
            </p>
            <p dir="auto" className="text-sm leading-6 text-slate">
              {[h.reason, h.updatedBy ?? "Automatic", when.dateTime(h.changedAt)].join(" · ")}
            </p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
