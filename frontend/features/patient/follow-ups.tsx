"use client";

import { StarIcon } from "lucide-react";
import { useId } from "react";
import { Controller, type Control } from "react-hook-form";
import type { z } from "zod";
import { ActionForm, FormDialog } from "@/components/form/action-form";
import { CheckboxField, TextField, TextareaField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Notice, PageHead, Panel } from "@/components/workspace/page";
import { Empty, Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { FollowUpView, PatientReviews } from "@/types/api";
import { followUpAnswerSchema, reviewSchema } from "@/validations/patient";
import { PatientStatus } from "./shared";

type ReviewInput = z.input<ReturnType<typeof reviewSchema>>;

function FollowUp({ followUp: f }: { followUp: FollowUpView }) {
  const t = useMessages("patient").followUps;
  const common = useMessages("common");
  const when = useWhen();
  const open = f.status === "SCHEDULED" || f.status === "RESPONDED";
  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-2">
        <div>
          <h2 lang="en" className="text-lg font-semibold">
            {f.title}
          </h2>
          <p className="mt-1 text-sm text-slate">
            {f.status === "SCHEDULED" ? fill(t.due, { date: when.date(f.dueAt) }) : fill(t.dueLater, { date: when.date(f.dueAt) })}
            {(f.doctorName ?? f.createdByName) && ` · ${fill(t.by, { name: f.doctorName ?? f.createdByName ?? "" })}`}
          </p>
        </div>
        <PatientStatus kind="followUp" value={f.status} />
      </div>
      <p lang="en" className="mt-4 max-w-3xl leading-7 whitespace-pre-line">
        {f.instructions}
      </p>
      {f.patientResponse && (
        <Notice title={fill(t.yours, { date: when.date(f.respondedAt) })} tone={f.needsAttention ? "warn" : "info"} className="mt-5">
          <p dir="auto" className="whitespace-pre-line">
            {f.patientResponse}
          </p>
          {f.needsAttention && <p className="mt-2 font-medium">{t.attention}</p>}
        </Notice>
      )}
      {open && (
        <FormDialog
          trigger={
            <Button className="mt-5" variant={f.patientResponse ? "outline" : "default"} aria-label={`${t.answer}: ${f.title}`}>
              {t.answer}
            </Button>
          }
          title={t.answerTitle}
          text={<span lang="en">{f.instructions}</span>}
          submit={t.send}
          schema={followUpAnswerSchema(common.errors)}
          values={{ response: f.patientResponse ?? "", needsAttention: f.needsAttention }}
          onSubmit={(v) => api.post(`/patient/follow-ups/${f.id}/respond`, v)}
          done={t.sent}
        >
          {({ control }) => (
            <>
              <TextareaField control={control} name="response" label={t.answerLabel} dir="auto" rows={6} maxLength={4000} />
              <CheckboxField control={control} name="needsAttention" label={t.attention} />
            </>
          )}
        </FormDialog>
      )}
    </Panel>
  );
}

function RatingField({ control }: { control: Control<ReviewInput> }) {
  const t = useMessages("patient").followUps;
  const id = useId();
  return (
    <Controller
      control={control}
      name="rating"
      render={({ field, fieldState: { error } }) => (
        <fieldset aria-describedby={error ? `${id}e` : undefined}>
          <legend className="mb-2 text-sm font-medium">{t.rating}</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="cursor-pointer rounded-md p-1 has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
                <input type="radio" name={field.name} value={n} checked={field.value === n} onChange={() => field.onChange(n)} onBlur={field.onBlur} className="sr-only" />
                <StarIcon aria-hidden="true" className={cn("size-7 stroke-[1.5]", n <= field.value ? "fill-chart-2 text-chart-2" : "text-chart-muted")} />
                <span className="sr-only">{fill(t.ratingValue, { count: n })}</span>
              </label>
            ))}
          </div>
          <FieldError id={`${id}e`} errors={[error]} className="mt-1" />
        </fieldset>
      )}
    />
  );
}

function Reviews() {
  const t = useMessages("patient").followUps;
  const common = useMessages("common");
  const when = useWhen();
  const { data } = useApi<PatientReviews>("/patient/reviews");
  if (!data) return null;
  return (
    <>
      {data.canReview && (
        <Panel title={t.review} text={fill(t.reviewText, { hospital: data.hospitalName ?? "" })}>
          <ActionForm
            schema={reviewSchema(common.errors)}
            values={{ rating: 0, title: "", body: "", displayName: "", publishConsent: false }}
            onSubmit={(v) => api.post("/patient/reviews", v)}
            submit={t.reviewSend}
            done={t.reviewDone}
            className="max-w-2xl"
          >
            {(form) => (
              <>
                <RatingField control={form.control as unknown as Control<ReviewInput>} />
                <TextField control={form.control} name="title" label={t.headline} dir="auto" maxLength={200} />
                <TextareaField control={form.control} name="body" label={t.body} dir="auto" rows={6} maxLength={3000} />
                <TextField control={form.control} name="displayName" label={t.displayName} hint={t.displayHint} maxLength={120} />
                <CheckboxField control={form.control} name="publishConsent" label={t.publish} hint={t.publishHint} />
              </>
            )}
          </ActionForm>
        </Panel>
      )}
      {data.reviews.length > 0 && (
        <Panel title={t.reviews}>
          <ul className="space-y-6">
            {data.reviews.map((r) => (
              <li key={r.id}>
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
                  <p dir="auto" className="font-semibold">
                    {r.title}
                  </p>
                  <PatientStatus kind="review" value={r.status} />
                </div>
                <p className="mt-0.5 text-sm text-slate">{[r.hospitalName, fill(t.ratingValue, { count: r.rating }), when.date(r.createdAt)].filter(Boolean).join(" · ")}</p>
                <p dir="auto" className="mt-2 max-w-3xl leading-7 whitespace-pre-line">
                  {r.body}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

const ORDER: FollowUpView["status"][] = ["SCHEDULED", "RESPONDED", "COMPLETED", "CANCELLED"];

export function FollowUps() {
  const t = useMessages("patient").followUps;
  const query = useApi<FollowUpView[]>("/patient/follow-ups");
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <div className="space-y-6">
        <Loaded query={query}>
          {(list) =>
            list.length === 0 ? (
              <Empty title={t.none} text={t.noneText} />
            ) : (
              <div className="space-y-6">
                {[...list]
                  .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.dueAt.localeCompare(b.dueAt))
                  .map((f) => (
                    <FollowUp key={f.id} followUp={f} />
                  ))}
              </div>
            )
          }
        </Loaded>
        <Reviews />
      </div>
    </>
  );
}
