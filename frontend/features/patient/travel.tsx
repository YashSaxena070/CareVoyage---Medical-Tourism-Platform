"use client";

import { ArrowRightIcon, BedDoubleIcon, CarIcon, LifeBuoyIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ConfirmButton, FormDialog } from "@/components/form/action-form";
import { CheckboxField, SelectField, TextField, TextareaField } from "@/components/form/fields";
import { Facts } from "@/components/site/section";
import { Button } from "@/components/ui/button";
import { OpenDocument } from "@/components/workspace/documents";
import { PlaceMap } from "@/components/map/place-map";
import { PageHead, Panel } from "@/components/workspace/page";
import { Empty, Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useLocale, useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { api } from "@/lib/api";
import { dateTime, money, number } from "@/lib/format";
import { toLocalInput } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { ItineraryEntry, ItineraryView } from "@/types/api";
import { INDIA } from "@/validations/common";
import { helpSchema, rideSchema } from "@/validations/patient";
import { PatientStatus } from "./shared";

/** Something the patient can ask for. The whole tile is one target. */
const TILE =
  "group flex h-full w-full items-start gap-4 sheet rounded-3xl p-5 text-start outline-none transition-[box-shadow,translate] duration-300 hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-3 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-60";

function TileContent({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <>
      <span className="mt-0.5 text-brand-600 [&_svg]:size-5">{icon}</span>
      <span className="flex-1">
        <span className="block font-semibold text-ink-950">{title}</span>
        <span className="mt-0.5 block text-sm leading-6 text-slate">{text}</span>
      </span>
      <ArrowRightIcon className="mt-1 size-4 shrink-0 text-brand-700 rtl:rotate-180" aria-hidden="true" />
    </>
  );
}

const RIDES = ["AIRPORT_PICKUP", "AIRPORT_DROP", "HOSPITAL_TRANSFER", "PRIVATE_CAR"] as const;
const HELP = ["VISA", "FLIGHT", "SIM_CARD", "TRANSLATION", "TOURISM", "OTHER"] as const;

function RideDialog({ travellers }: { travellers: number }) {
  const t = useMessages("patient").travel;
  const services = useMessages("workspace").services;
  const common = useMessages("common");
  return (
    <FormDialog
      trigger={
        <button type="button" className={TILE}>
          <TileContent icon={<CarIcon aria-hidden="true" />} title={t.rides} text={t.ridesText} />
        </button>
      }
      title={t.rideTitle}
      submit={t.submit}
      wide
      schema={rideSchema(common.errors, t.ridePast)}
      values={{ type: "AIRPORT_PICKUP" as (typeof RIDES)[number], startsAt: "", fromPlace: "", toPlace: "", flightNumber: "", passengers: String(travellers), wheelchair: false }}
      onSubmit={(v) => api.post("/patient/travel/requests", { ...v, flightNumber: v.flightNumber || null, attendant: false })}
      done={t.done}
    >
      {({ control }) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField control={control} name="type" label={t.rideType} options={RIDES.map((value) => ({ value, label: services[value] }))} />
          <TextField control={control} name="startsAt" type="datetime-local" min={toLocalInput(new Date(), INDIA)} label={t.rideAt} />
          <TextField control={control} name="fromPlace" label={t.from} placeholder={t.ridePlaces} />
          <TextField control={control} name="toPlace" label={t.to} placeholder={t.ridePlaces} />
          <TextField control={control} name="flightNumber" dir="ltr" label={t.flight} optional={common.optional} />
          <TextField control={control} name="passengers" type="number" inputMode="numeric" min={1} max={12} label={t.passengers} />
          <CheckboxField control={control} name="wheelchair" label={t.wheelchair} className="sm:col-span-2" />
        </div>
      )}
    </FormDialog>
  );
}

function HelpDialog({ tours }: { tours: boolean }) {
  const t = useMessages("patient").travel;
  const services = useMessages("workspace").services;
  const common = useMessages("common");
  return (
    <FormDialog
      trigger={
        <button type="button" className={TILE}>
          <TileContent icon={<LifeBuoyIcon aria-hidden="true" />} title={t.papers} text={t.papersText} />
        </button>
      }
      title={t.helpTitle}
      submit={t.submit}
      schema={helpSchema(common.errors)}
      values={{ type: "VISA" as (typeof HELP)[number], note: "" }}
      onSubmit={(v) => api.post("/patient/travel/requests", { type: v.type, note: v.note || null, wheelchair: false, attendant: false })}
      done={t.done}
    >
      {({ control }) => (
        <>
          <SelectField control={control} name="type" label={t.helpType} hint={tours ? undefined : t.tourLocked} options={HELP.filter((v) => tours || v !== "TOURISM").map((value) => ({ value, label: services[value] }))} />
          <TextareaField control={control} name="note" label={t.helpNote} optional={common.optional} maxLength={1000} />
        </>
      )}
    </FormDialog>
  );
}

function Entry({ entry: e, last }: { entry: ItineraryEntry; last: boolean }) {
  const t = useMessages("patient").travel;
  const services = useMessages("workspace").services;
  const locale = useLocale();
  const when = useWhen();
  const elsewhere = when.timeZone !== INDIA;
  const facts: [string, ReactNode][] = [];
  const add = (label: string, value: ReactNode) => value && facts.push([label, value]);
  if (e.fromPlace) add(t.from, e.fromPlace);
  if (e.toPlace) add(t.to, e.toPlace);
  add(t.flight, e.flightNumber && <span dir="ltr">{e.flightNumber}</span>);
  add(t.passengers, e.passengers && number(e.passengers, locale));
  add(t.guests, e.guests && number(e.guests, locale));
  add(t.room, e.roomType);
  add(t.address, e.address);
  add(e.type === "FLIGHT" ? t.airline : t.provider, e.providerName ?? e.partnerName);
  add(
    t.driver,
    e.driverName && (
      <>
        {e.driverName}
        {e.driverPhone && (
          <>
            {", "}
            <a dir="ltr" className="text-brand-700 hover:underline" href={`tel:${e.driverPhone.replace(/[^+\d]/g, "")}`}>
              {e.driverPhone}
            </a>
          </>
        )}
      </>
    ),
  );
  add(t.vehicle, e.vehicle);
  add(t.code, e.confirmationCode && <span dir="ltr">{e.confirmationCode}</span>);
  add(t.wheelchair, e.wheelchair && "✓");
  add(t.cost, e.amountInr !== null && e.amountInr > 0 && money(e.amountInr, "INR", locale));
  const live = e.status !== "CANCELLED" && e.status !== "REQUESTED";
  return (
    <li className="relative pb-8 ps-8 last:pb-0">
      {!last && <span aria-hidden="true" className="absolute start-[0.4375rem] top-3 -bottom-2 w-0.5 bg-line" />}
      <span aria-hidden="true" className={cn("absolute top-1.5 start-0 size-4 rounded-full border-2", live ? "border-brand-600 bg-brand-600" : "border-chart-muted bg-white")} />
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <p className="text-sm text-slate">
            {e.checkIn ? (
              fill(t.nights, { from: when.date(e.checkIn), to: when.date(e.checkOut) })
            ) : e.startsAt ? (
              <>
                {dateTime(e.startsAt, locale, INDIA)} ({t.india})
              </>
            ) : (
              t.open
            )}
          </p>
          <h3 className={cn("mt-0.5 text-base font-semibold", e.status === "CANCELLED" && "text-slate line-through")}>
            {e.requestedByPatient && e.kind !== "STAY" ? services[e.type] : <span lang="en">{e.title}</span>}
          </h3>
          {e.startsAt && elsewhere && <p className="text-sm text-slate">{fill(t.yourTime, { time: when.dateTime(e.startsAt) })}</p>}
        </div>
        <PatientStatus kind="booking" value={e.status} />
      </div>
      {e.detail && (
        <p dir="auto" className="mt-2 max-w-2xl text-sm leading-6 whitespace-pre-line">
          {e.detail}
        </p>
      )}
      {facts.length > 0 && (
        <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-slate">{label}</dt>
              <dd className="font-medium text-ink-900">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {e.documentId && (
        <div className="mt-4">
          <OpenDocument id={e.documentId} filename={e.title} label={t.ticket} />
        </div>
      )}
      {e.requestedByPatient && e.status === "REQUESTED" && (
        <ConfirmButton
          trigger={
            <Button variant="outline" size="sm" className="mt-4">
              {t.withdraw}
            </Button>
          }
          title={t.withdrawTitle}
          text={t.withdrawText}
          confirm={t.withdraw}
          danger
          onConfirm={() => api.post(`/patient/travel/requests/${e.kind}/${e.id}/cancel`)}
          done={t.withdrawn}
        />
      )}
    </li>
  );
}

export function Travel() {
  const t = useMessages("patient").travel;
  const locale = useLocale();
  const when = useWhen();
  const query = useApi<ItineraryView>("/patient/travel");
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <Loaded query={query}>
        {(plan) => (
          <div className="space-y-8">
            <section>
              <h2 className="mb-4 text-lg font-semibold">{t.ask}</h2>
              <ul className="grid gap-4 md:grid-cols-3">
                <li>
                  <RideDialog travellers={plan.companions + 1} />
                </li>
                <li>
                  <Link href="/patient/travel/stays" className={TILE}>
                    <TileContent icon={<BedDoubleIcon aria-hidden="true" />} title={t.stays} text={t.staysText} />
                  </Link>
                </li>
                <li>
                  <HelpDialog tours={plan.tourismCleared} />
                </li>
              </ul>
            </section>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
              {plan.entries.length === 0 ? (
                <Empty title={t.none} text={t.noneText} />
              ) : (
                <Panel title={t.plan}>
                  {plan.places.length > 0 && <PlaceMap places={plan.places} className="mb-8" />}
                  <ol>
                    {plan.entries.map((e, i) => (
                      <Entry key={e.id} entry={e} last={i === plan.entries.length - 1} />
                    ))}
                  </ol>
                </Panel>
              )}
              <Panel className="h-fit max-lg:order-first">
                <PatientStatus kind="itinerary" value={plan.status} className="mb-4 text-base font-semibold" />
                <Facts
                  items={[
                    [t.arrival, plan.arrivalDate ? when.date(plan.arrivalDate) : t.open],
                    [t.departure, plan.departureDate ? when.date(plan.departureDate) : t.open],
                    [t.city, plan.destinationCity ?? t.open],
                    [t.companions, number(plan.companions, locale)],
                    ...(plan.confirmedTotalInr > 0 ? ([[t.total, money(plan.confirmedTotalInr, "INR", locale)]] as [string, ReactNode][]) : []),
                  ]}
                />
                {plan.note && (
                  <p dir="auto" className="mt-4 text-sm leading-6 whitespace-pre-line">
                    {plan.note}
                  </p>
                )}
              </Panel>
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}
