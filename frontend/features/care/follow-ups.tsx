"use client";

import Link from "next/link";
import { ConfirmButton, FormDialog } from "@/components/form/action-form";
import { TextareaField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { ApiList } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { Empty } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { staffOptions } from "@/lib/labels";
import { toLocalInput } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { FollowUpView } from "@/types/api";
import { followUpSchema } from "@/validations/staff";

type Area = "doctor" | "agency";

/** Asks a patient after the treatment how things are going. */
export function FollowUpDialog({ path }: { path: string }) {
  const { errors } = useMessages("common");
  const when = useWhen();
  return (
    <FormDialog
      trigger={<Button>Plan a follow-up</Button>}
      title="Plan a follow-up"
      text="The patient is reminded and answers in writing."
      schema={followUpSchema(errors, when.timeZone)}
      values={{ title: "", instructions: "", dueAt: "" }}
      onSubmit={(v) => api.post<FollowUpView>(path, v)}
      submit="Plan it"
      done="The patient was informed"
    >
      {({ control }) => (
        <>
          <TextField control={control} name="title" label="Title" placeholder="Two weeks after surgery" maxLength={200} />
          <TextareaField control={control} name="instructions" label="What do you want to know?" rows={5} maxLength={4000} />
          <TextField control={control} name="dueAt" type="datetime-local" min={toLocalInput(new Date(), when.timeZone)} label={`Answer wanted by (${when.zone()})`} />
        </>
      )}
    </FormDialog>
  );
}

export function FollowUpCard({ f, area, showPatient = true }: { f: FollowUpView; area: Area; showPatient?: boolean }) {
  const when = useWhen();
  const open = f.status === "SCHEDULED" || f.status === "RESPONDED";
  return (
    <article className="rounded-xl border border-line bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold">{f.title}</h3>
          <p className="mt-1 text-sm leading-6 text-slate">
            {showPatient && (area === "agency" ? <Link className="font-medium text-teal-700 hover:underline" href={`/coordinator/patients/${f.patientId}`}>{f.patientName}</Link> : <span className="font-medium text-navy-950">{f.patientName}</span>)}
            {showPatient && " · "}
            Due {when.dateTime(f.dueAt)}
            {f.createdByName && ` · From ${f.createdByName}`}
          </p>
        </div>
        {f.needsAttention ? <Status value="NEEDS_ATTENTION" label="Patient asks for help" tone="bad" /> : <Status value={f.status} label={f.status === "RESPONDED" ? "Answered" : undefined} />}
      </div>
      <p className="mt-4 max-w-3xl leading-7 whitespace-pre-line">{f.instructions}</p>
      {f.patientResponse && (
        <div className={cn("mt-4 rounded-lg px-5 py-4 text-sm leading-6 ring-1 ring-inset", f.needsAttention ? "bg-red-50 ring-red-700/15" : "bg-teal-50 ring-teal-700/15")}>
          <p className="font-semibold">Answer of {when.dateTime(f.respondedAt)}</p>
          <p dir="auto" className="mt-1 whitespace-pre-line">
            {f.patientResponse}
          </p>
        </div>
      )}
      {open && (
        <ConfirmButton
          trigger={
            <Button variant="outline" className="mt-5">
              Mark as done
            </Button>
          }
          title="Is this follow-up done?"
          text={f.patientResponse ? "Do this after you have read the answer and acted on it." : "The patient has not answered yet and can no longer do so afterwards."}
          confirm="Mark as done"
          onConfirm={() => api.post(`/${area}/follow-ups/${f.id}/complete`)}
          done="The follow-up is done"
        />
      )}
    </article>
  );
}

export function FollowUpList({ area }: { area: Area }) {
  return (
    <>
      <PageHead title="Follow-ups" text="Answers of patients who asked for help stand first." />
      <ApiList<FollowUpView>
        path={`/${area}/follow-ups`}
        size={10}
        filters={[
          { name: "needsAttention", label: "Show", all: "All follow-ups", options: [{ value: "true", label: "Patient asks for help" }] },
          { name: "status", label: "Status", all: "Every status", options: staffOptions(["SCHEDULED", "RESPONDED", "COMPLETED", "CANCELLED"]) },
        ]}
      >
        {(rows) =>
          rows.length === 0 ? (
            <Empty title="No follow-up matches" />
          ) : (
            <div className="space-y-5">
              {rows.map((f) => (
                <FollowUpCard key={f.id} f={f} area={area} />
              ))}
            </div>
          )
        }
      </ApiList>
    </>
  );
}
