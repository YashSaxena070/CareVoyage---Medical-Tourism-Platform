"use client";

import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { ActionForm, ConfirmButton } from "@/components/form/action-form";
import { SelectField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldError } from "@/components/ui/field";
import { Panel } from "@/components/workspace/page";
import { Empty, Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { dayIn, fromLocalInput } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { SlotView } from "@/types/api";
import { periodSchema } from "@/validations/staff";

function byDay(slots: SlotView[], label: (value: string) => string) {
  const days = new Map<string, SlotView[]>();
  for (const slot of slots) days.set(label(slot.startsAt), [...(days.get(label(slot.startsAt)) ?? []), slot]);
  return [...days];
}

/** The free times of a doctor as choices inside a form. */
// The output type of the form does not matter here
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function SlotChoices<T extends FieldValues>({ control, name, path, none, single }: { control: Control<T, any, any>; name: FieldPath<T>; path: string; none: ReactNode; single?: boolean }) {
  const when = useWhen();
  const query = useApi<SlotView[]>(path);
  return (
    <Loaded query={query}>
      {(slots) => {
        const free = slots.filter((s) => s.status === "AVAILABLE");
        if (free.length === 0) return <Empty title="No free times in the next 60 days">{none}</Empty>;
        return (
          <Controller
            control={control}
            name={name}
            render={({ field, fieldState: { error } }) => {
              const chosen = field.value as string[];
              return (
                <fieldset>
                  <legend className="mb-2 text-sm font-medium">{single ? "New time" : "Times"} ({when.zone(free[0].startsAt)})</legend>
                  <div className="max-h-72 space-y-4 overflow-y-auto rounded-2xl border border-line p-4">
                    {byDay(free, when.longDate).map(([day, items]) => (
                      <div key={day}>
                        <p className="mb-2 text-sm text-slate">{day}</p>
                        <div className="flex flex-wrap gap-2">
                          {items.map((s) => (
                            <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-line px-3 py-2 text-sm tabular-nums transition-colors hover:bg-mist has-data-checked:border-brand-600 has-data-checked:bg-brand-50">
                              {single ? (
                                <input type="radio" name={name} className="size-4 accent-brand-600" checked={chosen.includes(s.id)} onBlur={field.onBlur} onChange={() => field.onChange([s.id])} />
                              ) : (
                                <Checkbox checked={chosen.includes(s.id)} onBlur={field.onBlur} onCheckedChange={(on) => field.onChange(on ? [...chosen, s.id] : chosen.filter((x) => x !== s.id))} />
                              )}
                              {when.time(s.startsAt)}
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  <FieldError errors={[error]} className="mt-2" />
                </fieldset>
              );
            }}
          />
        );
      }}
    </Loaded>
  );
}

const SLOT = {
  AVAILABLE: "border-line bg-white",
  OFFERED: "border-amber-700/25 bg-amber-50",
  BOOKED: "border-brand-700/25 bg-brand-50",
  CANCELLED: "hidden",
};
const SLOT_TEXT = { AVAILABLE: "free", OFFERED: "offered", BOOKED: "booked", CANCELLED: "" };

/** Publishes the times at which a doctor can see patients by video. */
export function Availability({ path, minutes }: { path: string; minutes?: number }) {
  const { errors } = useMessages("common");
  const when = useWhen();
  const query = useApi<SlotView[]>(path);
  const add = async (v: { day: string; from: string; until: string; weeks: string }) => {
    for (let week = 0; week < Number(v.weeks); week++) {
      const day = new Date(`${v.day}T00:00:00Z`);
      day.setUTCDate(day.getUTCDate() + week * 7);
      const date = day.toISOString().slice(0, 10);
      await api.post(path, { from: fromLocalInput(`${date}T${v.from}`, when.timeZone), until: fromLocalInput(`${date}T${v.until}`, when.timeZone) });
    }
  };
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Panel title="Next 60 days" text={`All times are in your time zone, ${when.zone()}.`}>
        <Loaded query={query}>
          {(slots) => {
            const days = byDay(slots.filter((s) => s.status !== "CANCELLED"), when.longDate);
            if (days.length === 0) return <Empty title="No times published yet" text="Patients can be offered times as soon as you add a period." />;
            return (
              <ul className="divide-y divide-line">
                {days.map(([day, items]) => (
                  <li key={day} className="grid gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[13rem_1fr]">
                    <p className="pt-1.5 text-sm font-medium">{day}</p>
                    <ul className="flex flex-wrap gap-2">
                      {items.map((s) => (
                        <li key={s.id} className={cn("flex items-center gap-1.5 rounded-md border py-1 ps-3 text-sm tabular-nums", s.status === "AVAILABLE" ? "pe-1" : "pe-3", SLOT[s.status])}>
                          {when.time(s.startsAt)}
                          <span className={cn("text-slate", s.status === "AVAILABLE" && "sr-only")}>{SLOT_TEXT[s.status]}</span>
                          {s.status === "AVAILABLE" && (
                            <ConfirmButton
                              trigger={
                                <Button variant="ghost" size="icon-xs" aria-label={`Remove ${day}, ${when.time(s.startsAt)}`}>
                                  <XIcon />
                                </Button>
                              }
                              title="Remove this time?"
                              text={`${day}, ${when.time(s.startsAt)}. It can no longer be offered to patients.`}
                              confirm="Remove"
                              onConfirm={() => api.delete(`${path}/${s.id}`)}
                              done="The time was removed"
                            />
                          )}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            );
          }}
        </Loaded>
      </Panel>
      <Panel title="Add a period" text={minutes ? `It is split into consultations of ${minutes} minutes.` : "It is split into consultations of the length in the doctor's profile."}>
        <ActionForm
          schema={periodSchema(errors, when.timeZone)}
          values={{ day: "", from: "10:00", until: "12:00", weeks: "1" }}
          onSubmit={add}
          submit="Add times"
          done="The times were published"
        >
          {({ control }) => (
            <>
              <TextField control={control} name="day" type="date" min={dayIn(when.timeZone)} max={dayIn(when.timeZone, 119)} label="Day" />
              <div className="grid grid-cols-2 gap-4">
                <TextField control={control} name="from" type="time" label="From" />
                <TextField control={control} name="until" type="time" label="Until" />
              </div>
              <SelectField
                control={control}
                name="weeks"
                label="Repeat"
                options={[
                  { value: "1", label: "Only on this day" },
                  { value: "2", label: "Weekly, 2 times" },
                  { value: "4", label: "Weekly, 4 times" },
                  { value: "8", label: "Weekly, 8 times" },
                ]}
              />
            </>
          )}
        </ActionForm>
      </Panel>
    </div>
  );
}
