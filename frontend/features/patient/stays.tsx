"use client";

import { useRouter } from "next/navigation";
import { useWatch, type Control } from "react-hook-form";
import type { z } from "zod";
import { FormDialog } from "@/components/form/action-form";
import { CheckboxField, TextField } from "@/components/form/fields";
import { DemoTag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { Filters } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { Empty, Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useUrlState } from "@/hooks/use-url-state";
import { useLocale, useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { api } from "@/lib/api";
import { joined, kilometres, money, number } from "@/lib/format";
import { dayIn } from "@/lib/time";
import type { AccommodationView, ItineraryView } from "@/types/api";
import { INDIA } from "@/validations/common";
import { staySchema } from "@/validations/patient";

const TYPES = ["HOTEL", "SERVICED_APARTMENT", "GUEST_HOUSE"] as const;
type Input = z.input<ReturnType<typeof staySchema>>;

/** What the chosen nights cost. It appears as soon as both dates are there. */
function StayTotal({ control, rate }: { control: Control<Input>; rate: number }) {
  const t = useMessages("patient").stays;
  const locale = useLocale();
  const [from, to] = useWatch({ control, name: ["checkIn", "checkOut"] });
  const nights = from && to ? Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) : 0;
  if (!(nights > 0)) return null;
  return <p className="rounded-lg bg-mist px-5 py-3 text-sm font-medium">{fill(t.total, { nights: number(nights, locale), amount: money(nights * rate, "INR", locale) })}</p>;
}

function RequestStay({ place: p, plan }: { place: AccommodationView; plan: ItineraryView | undefined }) {
  const t = useMessages("patient");
  const common = useMessages("common");
  const router = useRouter();
  const today = dayIn(INDIA);
  const known = (day: string | null | undefined) => (day && day >= today ? day : "");
  return (
    <FormDialog
      trigger={<Button aria-label={`${t.stays.request}: ${p.name}`}>{t.stays.request}</Button>}
      title={fill(t.stays.requestTitle, { name: p.name })}
      submit={t.travel.submit}
      schema={staySchema(common.errors, t.stays.order)}
      values={{ checkIn: known(plan?.arrivalDate), checkOut: known(plan?.departureDate), passengers: String(Math.min((plan?.companions ?? 0) + 1, p.maxGuests)), attendant: false }}
      onSubmit={(v) => api.post("/patient/travel/requests", { ...v, type: "STAY", accommodationId: p.id, wheelchair: false })}
      done={t.travel.done}
      onDone={() => router.push("/patient/travel")}
    >
      {({ control }) => (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField control={control} name="checkIn" type="date" min={today} label={t.stays.checkIn} />
            <TextField control={control} name="checkOut" type="date" min={dayIn(INDIA, 1)} label={t.stays.checkOut} />
            <TextField control={control} name="passengers" type="number" inputMode="numeric" min={1} max={p.maxGuests} label={t.stays.people} />
          </div>
          <CheckboxField control={control} name="attendant" label={t.stays.attendant} />
          <StayTotal control={control as unknown as Control<Input>} rate={p.nightlyRateInr} />
        </>
      )}
    </FormDialog>
  );
}

export function Stays() {
  const texts = useMessages("patient");
  const t = texts.stays;
  const types = useMessages("workspace").stays;
  const common = useMessages("common");
  const locale = useLocale();
  const url = useUrlState();
  const cities = useApi<string[]>("/public/hospital-cities");
  const plan = useApi<ItineraryView>("/patient/travel");
  const query = useApi<AccommodationView[]>("/patient/accommodations", { params: { city: url.get("city"), type: url.get("type"), stepFree: url.get("stepFree") === "true" } });
  return (
    <>
      <PageHead back={{ href: "/patient/travel", label: t.back }} title={t.title} text={t.text} />
      <Filters
        filters={[
          { name: "city", label: t.city, all: t.allCities, options: cities.data?.map((c) => ({ value: c, label: c })) ?? [] },
          { name: "type", label: t.type, all: t.allTypes, options: TYPES.map((value) => ({ value, label: types[value] })) },
          { name: "stepFree", label: texts.travel.wheelchair, all: common.all, options: [{ value: "true", label: t.stepFree }] },
        ]}
      />
      <Loaded query={query}>
        {(places) =>
          places.length === 0 ? (
            <Empty title={t.none} />
          ) : (
            <ul className="divide-y divide-line rounded-xl border border-line">
              {places.map((p) => (
                <li key={p.id} className="grid items-start gap-x-8 gap-y-4 p-5 sm:p-6 md:grid-cols-[1fr_auto]">
                  <div>
                    <p className="flex flex-wrap items-center gap-2 text-sm text-slate">
                      {joined([types[p.type], p.city], locale)}
                      {p.demo && <DemoTag>{common.demo}</DemoTag>}
                    </p>
                    <h2 className="mt-1 font-heading text-xl font-medium text-navy-950">{p.name}</h2>
                    <p className="mt-1.5 text-sm leading-6 text-slate">
                      {[
                        p.nearHospitalName && p.distanceKm !== null && fill(t.near, { distance: kilometres(p.distanceKm, locale), hospital: p.nearHospitalName }),
                        fill(t.guests, { count: number(p.maxGuests, locale) }),
                        p.wheelchairAccessible && t.accessible,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p lang="en" className="mt-1 text-sm leading-6 text-slate">
                      {p.amenities.join(", ")}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-6 md:flex-col md:items-end md:gap-4">
                    <p className="md:text-end">
                      <span className="text-lg font-semibold text-navy-950 tabular-nums">{money(p.nightlyRateInr, "INR", locale)}</span>
                      <span className="block text-sm text-slate">{t.night}</span>
                    </p>
                    <RequestStay place={p} plan={plan.data} key={plan.data ? "plan" : "empty"} />
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </>
  );
}
