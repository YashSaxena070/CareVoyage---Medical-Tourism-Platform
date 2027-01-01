"use client";

import { BedDoubleIcon, CarIcon, TicketsPlaneIcon, type LucideIcon } from "lucide-react";
import type { ReactElement } from "react";
import { useWatch, type Control } from "react-hook-form";
import type { z } from "zod";
import { FormDialog } from "@/components/form/action-form";
import { CheckboxField, ComboboxField, SelectField, TextareaField, TextField } from "@/components/form/fields";
import { PositionField } from "@/components/map/position-field";
import { Tag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { OpenDocument } from "@/components/workspace/documents";
import { Details, Panel } from "@/components/workspace/page";
import { Loaded } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { dateTime, inr } from "@/lib/format";
import { staffOptions } from "@/lib/labels";
import { toLocalInput } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { AccommodationView, BookingKind, DocumentView, ItineraryEntry, ItineraryStatus, ItineraryView } from "@/types/api";
import { planSchema, serviceSchema, stayBookingSchema, transportSchema } from "@/validations/agency";
import { INDIA, writePosition } from "@/validations/common";
import { usePartnerOptions } from "./shared";

const RIDES = ["AIRPORT_PICKUP", "AIRPORT_DROP", "HOSPITAL_TRANSFER", "PRIVATE_CAR"] as const;
const SERVICES = ["FLIGHT", "VISA", "SIM_CARD", "TRANSLATION", "TOURISM", "OTHER"] as const;
export const BOOKING_STATES = staffOptions(["REQUESTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]);
const STATUS_HINT = "A travel partner can confirm a requested booking.";

const PLAN: Record<ItineraryStatus, string> = { PLANNING: "Being planned", CONFIRMED: "Confirmed", ARRIVED: "The patient has arrived", COMPLETED: "Completed" };
export const KIND_ICONS: Record<BookingKind, LucideIcon> = { SERVICE: TicketsPlaneIcon, TRANSPORT: CarIcon, STAY: BedDoubleIcon };

const typed = (value: string | number | null | undefined) => (value == null ? "" : String(value));
const inIndia = (value: string | null | undefined) => (value ? toLocalInput(value, INDIA) : "");
const nightsOf = (e: ItineraryEntry) => Math.round((Date.parse(e.checkOut!) - Date.parse(e.checkIn!)) / 86_400_000);

interface BookingDialogProps {
  patientId: string;
  entry?: ItineraryEntry;
  trigger: ReactElement;
}
const save = (path: string, entry: ItineraryEntry | undefined, body: unknown) => (entry ? api.put<ItineraryView>(`${path}/${entry.id}`, body) : api.post<ItineraryView>(path, body));
const DONE = "The travel plan was updated";

interface ServiceFieldsProps {
  control: Control<z.input<ReturnType<typeof serviceSchema>>, unknown, z.output<ReturnType<typeof serviceSchema>>>;
  tours: boolean;
  papers: DocumentView[];
}

/** A flight asks for the airline and both airports, every other service for a company and places. */
function ServiceFields({ control, tours, papers }: ServiceFieldsProps) {
  const { optional } = useMessages("common");
  const labels = useMessages("workspace").services;
  const partners = usePartnerOptions();
  const flight = useWatch({ control, name: "type" }) === "FLIGHT";
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <SelectField
        control={control}
        name="type"
        label="Service"
        hint={tours ? undefined : "A tour is possible after a doctor has allowed it."}
        options={SERVICES.filter((v) => tours || v !== "TOURISM").map((value) => ({ value, label: labels[value] }))}
      />
      <SelectField control={control} name="status" label="Status" hint={STATUS_HINT} options={BOOKING_STATES} />
      <TextField control={control} name="title" label="Title" className="sm:col-span-2" maxLength={200} placeholder="For example: Flight Paris to Kochi" />
      {flight && <TextField control={control} name="flightNumber" label="Flight number" optional={optional} maxLength={20} />}
      <TextField control={control} name="providerName" label={flight ? "Airline" : "Company"} optional={optional} maxLength={160} />
      <TextField control={control} name="fromPlace" label={flight ? "Departure airport" : "From"} optional={optional} maxLength={160} />
      <TextField control={control} name="toPlace" label={flight ? "Arrival airport" : "To"} optional={optional} maxLength={160} />
      <TextField control={control} name="startsAt" type="datetime-local" label={flight ? "Departure" : "Starts"} optional={optional} />
      <TextField control={control} name="endsAt" type="datetime-local" label={flight ? "Arrival" : "Ends"} optional={optional} />
      <TextField control={control} name="confirmationCode" label="Booking code" optional={optional} maxLength={80} />
      <TextField control={control} name="amountInr" label="Cost in rupees" inputMode="decimal" />
      <SelectField control={control} name="documentId" label="Ticket or paper" optional={optional} hint="Add the file under Documents first." placeholder="None" options={papers.map((d) => ({ value: d.id, label: d.filename }))} />
      <SelectField control={control} name="partnerId" label="Travel partner" optional={optional} placeholder="None" options={partners} />
      <TextareaField control={control} name="detail" label="Details for the patient" optional={optional} className="sm:col-span-2" rows={3} maxLength={1000} />
    </div>
  );
}

function ServiceDialog({ patientId, entry: e, trigger, tours }: BookingDialogProps & { tours: boolean }) {
  const { errors } = useMessages("common");
  const documents = useApi<DocumentView[]>(`/agency/patients/${patientId}/documents`);
  return (
    <FormDialog
      wide
      trigger={trigger}
      title={e ? `Change ${e.title}` : "Add a service"}
      text="Enter all times as the clock in India shows them."
      schema={serviceSchema(errors)}
      values={{
        type: e?.type ?? "FLIGHT",
        status: e?.status ?? "REQUESTED",
        title: typed(e?.title),
        detail: typed(e?.detail),
        providerName: typed(e?.providerName),
        confirmationCode: typed(e?.confirmationCode),
        startsAt: inIndia(e?.startsAt),
        endsAt: inIndia(e?.endsAt),
        fromPlace: typed(e?.fromPlace),
        toPlace: typed(e?.toPlace),
        amountInr: typed(e?.amountInr ?? 0),
        partnerId: typed(e?.partnerId),
        flightNumber: typed(e?.flightNumber),
        documentId: typed(e?.documentId),
      }}
      onSubmit={(v) => save(`/agency/patients/${patientId}/bookings`, e, v)}
      submit="Save"
      done={DONE}
    >
      {({ control }) => <ServiceFields control={control} tours={tours} papers={(documents.data ?? []).filter((d) => d.category === "TRAVEL")} />}
    </FormDialog>
  );
}

function RideDialog({ patientId, entry: e, trigger }: BookingDialogProps) {
  const { errors, optional } = useMessages("common");
  const labels = useMessages("workspace").services;
  const partners = usePartnerOptions();
  return (
    <FormDialog
      wide
      trigger={trigger}
      title={e ? `Change ${e.title}` : "Add a ride"}
      text="Enter the time as the clock in India shows it."
      schema={transportSchema(errors)}
      values={{
        type: e?.type ?? "AIRPORT_PICKUP",
        status: e?.status ?? "REQUESTED",
        pickupAt: inIndia(e?.startsAt),
        pickupPlace: typed(e?.fromPlace),
        dropPlace: typed(e?.toPlace),
        flightNumber: typed(e?.flightNumber),
        passengers: typed(e?.passengers ?? 1),
        wheelchair: e?.wheelchair ?? false,
        driverName: typed(e?.driverName),
        driverPhone: typed(e?.driverPhone),
        vehicle: typed(e?.vehicle),
        amountInr: typed(e?.amountInr ?? 0),
        partnerId: typed(e?.partnerId),
        position: writePosition(e?.position),
      }}
      onSubmit={(v) => save(`/agency/patients/${patientId}/transport`, e, v)}
      submit="Save"
      done={DONE}
    >
      {({ control }) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField control={control} name="type" label="Ride" options={RIDES.map((value) => ({ value, label: labels[value] }))} />
          <SelectField control={control} name="status" label="Status" hint={STATUS_HINT} options={BOOKING_STATES} />
          <TextField control={control} name="pickupAt" type="datetime-local" label="Pickup" />
          <TextField control={control} name="flightNumber" label="Flight number" optional={optional} maxLength={20} />
          <TextField control={control} name="pickupPlace" label="Pickup place" maxLength={200} />
          <TextField control={control} name="dropPlace" label="Destination" maxLength={200} />
          <TextField control={control} name="passengers" label="Passengers" inputMode="numeric" />
          <TextField control={control} name="amountInr" label="Cost in rupees" inputMode="decimal" />
          <CheckboxField control={control} name="wheelchair" label="The car must take a wheelchair" className="sm:col-span-2" />
          <SelectField control={control} name="partnerId" label="Travel partner" optional={optional} placeholder="None" options={partners} />
          <TextField control={control} name="driverName" label="Driver" optional={optional} maxLength={160} />
          <TextField control={control} name="driverPhone" type="tel" label="Phone of the driver" optional={optional} maxLength={32} />
          <TextField control={control} name="vehicle" label="Car and number plate" optional={optional} maxLength={120} />
          <PositionField control={control} name="position" label="Meeting point on the map" kind="PICKUP" className="sm:col-span-2" />
        </div>
      )}
    </FormDialog>
  );
}

function StayDialog({ patientId, entry: e, trigger }: BookingDialogProps) {
  const { errors, optional } = useMessages("common");
  const partners = usePartnerOptions();
  const places = useApi<AccommodationView[]>("/agency/accommodations");
  return (
    <FormDialog
      wide
      trigger={trigger}
      title={e ? `Change the stay at ${e.title}` : "Add a stay"}
      schema={stayBookingSchema(errors)}
      values={{
        accommodationId: typed(e?.accommodationId),
        status: e?.status ?? "REQUESTED",
        checkIn: typed(e?.checkIn),
        checkOut: typed(e?.checkOut),
        guests: typed(e?.guests ?? 1),
        attendant: e?.attendant ?? false,
        nightlyRateInr: e?.amountInr ? String(Math.round((e.amountInr / nightsOf(e)) * 100) / 100) : "",
        confirmationCode: typed(e?.confirmationCode),
        partnerId: typed(e?.partnerId),
        roomType: typed(e?.roomType),
      }}
      onSubmit={(v) => save(`/agency/patients/${patientId}/stays`, e, v)}
      submit="Save"
      done={DONE}
    >
      {({ control }) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <ComboboxField
            control={control}
            name="accommodationId"
            label="Place to stay"
            className="sm:col-span-2"
            placeholder="Choose a place"
            search="Name, city or hospital"
            empty="No place matches"
            options={(places.data ?? []).filter((a) => a.active || a.id === e?.accommodationId).map((a) => ({ value: a.id, label: `${a.name}, ${a.city}`, hint: `${inr(a.nightlyRateInr)} a night`, keywords: [a.nearHospitalName ?? ""] }))}
          />
          <TextField control={control} name="checkIn" type="date" label="Check-in" />
          <TextField control={control} name="checkOut" type="date" label="Check-out" />
          <TextField control={control} name="guests" label="Guests" inputMode="numeric" />
          <TextField control={control} name="roomType" label="Room" optional={optional} maxLength={60} placeholder="For example: Double room" />
          <SelectField control={control} name="status" label="Status" hint={STATUS_HINT} options={BOOKING_STATES} />
          <TextField control={control} name="nightlyRateInr" label="Agreed rate per night in rupees" optional={optional} hint="Without an entry, the usual rate of the place applies." inputMode="decimal" />
          <TextField control={control} name="confirmationCode" label="Booking code" optional={optional} maxLength={80} />
          <SelectField control={control} name="partnerId" label="Travel partner" optional={optional} placeholder="None" options={partners} />
          <CheckboxField control={control} name="attendant" label="A companion stays there as well" className="self-end pb-2" />
        </div>
      )}
    </FormDialog>
  );
}

function PlanDialog({ patientId, plan }: { patientId: string; plan: ItineraryView }) {
  const { errors, optional } = useMessages("common");
  return (
    <FormDialog
      wide
      trigger={<Button variant="outline">Edit the plan</Button>}
      title="Travel plan"
      text="The patient sees these dates and your note."
      schema={planSchema(errors)}
      values={{
        arrivalDate: typed(plan.arrivalDate),
        departureDate: typed(plan.departureDate),
        destinationCity: typed(plan.destinationCity),
        companions: typed(plan.companions),
        status: plan.status,
        note: typed(plan.note),
      }}
      onSubmit={(v) => api.put<ItineraryView>(`/agency/patients/${patientId}/itinerary`, v)}
      submit="Save"
      done={DONE}
    >
      {({ control }) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField control={control} name="arrivalDate" type="date" label="Arrival in India" optional={optional} />
          <TextField control={control} name="departureDate" type="date" label="Departure" optional={optional} />
          <TextField control={control} name="destinationCity" label="City" optional={optional} maxLength={80} />
          <TextField control={control} name="companions" label="Companions" inputMode="numeric" />
          <SelectField control={control} name="status" label="Status" className="sm:col-span-2" options={(Object.keys(PLAN) as ItineraryStatus[]).map((value) => ({ value, label: PLAN[value] }))} />
          <TextareaField control={control} name="note" label="Note for the patient" optional={optional} className="sm:col-span-2" rows={3} maxLength={1000} />
        </div>
      )}
    </FormDialog>
  );
}

function Entry({ patientId, entry: e, tours }: { patientId: string; entry: ItineraryEntry; tours: boolean }) {
  const labels = useMessages("workspace").services;
  const when = useWhen();
  const Icon = KIND_ICONS[e.kind];
  const props = {
    patientId,
    entry: e,
    trigger: (
      <Button variant="outline" size="sm" aria-label={`Change ${e.title}`}>
        Change
      </Button>
    ),
  };
  return (
    <li className="flex gap-4 py-5 first:pt-0 last:pb-0">
      <Icon className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <div className="min-w-0">
            <p className="text-sm text-slate">
              {labels[e.type]}
              {" · "}
              {e.checkIn ? `${when.date(e.checkIn)} to ${when.date(e.checkOut)}` : e.startsAt ? `${dateTime(e.startsAt, "en", INDIA)}${e.endsAt ? ` to ${dateTime(e.endsAt, "en", INDIA)}` : ""}` : "No date yet"}
            </p>
            <h3 className={cn("mt-0.5 font-semibold", e.status === "CANCELLED" && "text-slate line-through")}>{e.title}</h3>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {e.requestedByPatient && <Tag>Asked for by the patient</Tag>}
            <Status value={e.status} />
            {e.kind === "SERVICE" ? <ServiceDialog {...props} tours={tours} /> : e.kind === "TRANSPORT" ? <RideDialog {...props} /> : <StayDialog {...props} />}
          </div>
        </div>
        {e.detail && (
          <p dir="auto" className="mt-2 max-w-2xl text-sm leading-6 whitespace-pre-line">
            {e.detail}
          </p>
        )}
        <Details
          className="mt-3"
          items={[
            ["From", e.fromPlace],
            ["To", e.toPlace],
            ["Flight", e.flightNumber],
            ["Passengers", e.passengers],
            ["Guests", e.guests],
            ["Room", e.roomType],
            ["Address", e.address],
            ["Partner", e.partnerName],
            [e.type === "FLIGHT" ? "Airline" : "Company", e.providerName],
            ["Driver", e.driverName && [e.driverName, e.driverPhone].filter(Boolean).join(", ")],
            ["Car", e.vehicle],
            ["Booking code", e.confirmationCode],
            ["Wheelchair", e.wheelchair && "Needed"],
            ["Companion", e.attendant && "Stays as well"],
            ["Cost", !!e.amountInr && inr(e.amountInr)],
            ["Ticket", e.documentId && <OpenDocument key="ticket" id={e.documentId} filename={e.title} />],
          ]}
        />
      </div>
    </li>
  );
}

export function TravelPlan({ patientId }: { patientId: string }) {
  const when = useWhen();
  const query = useApi<ItineraryView>(`/agency/patients/${patientId}/itinerary`);
  return (
    <Loaded query={query}>
      {(plan) => (
        <div className="space-y-6">
          <Panel title="Travel plan" action={<PlanDialog patientId={patientId} plan={plan} />}>
            <Details
              items={[
                ["Status", <Status key="status" value={plan.status} label={PLAN[plan.status]} />],
                ["Arrival", plan.arrivalDate ? when.date(plan.arrivalDate) : "Open"],
                ["Departure", plan.departureDate ? when.date(plan.departureDate) : "Open"],
                ["City", plan.destinationCity ?? "Open"],
                ["Companions", plan.companions],
                ["Confirmed bookings", inr(plan.confirmedTotalInr)],
              ]}
            />
            {plan.note && (
              <p dir="auto" className="mt-5 max-w-3xl leading-7 whitespace-pre-line">
                {plan.note}
              </p>
            )}
          </Panel>
          <Panel
            title="Bookings"
            text={plan.tourismCleared ? "All times are the time in India. A doctor has allowed tours." : "All times are the time in India."}
            action={
              <>
                <RideDialog patientId={patientId} trigger={<Button variant="outline">Add a ride</Button>} />
                <StayDialog patientId={patientId} trigger={<Button variant="outline">Add a stay</Button>} />
                <ServiceDialog patientId={patientId} tours={plan.tourismCleared} trigger={<Button variant="outline">Add a service</Button>} />
              </>
            }
          >
            {plan.entries.length === 0 ? (
              <p className="py-6 text-center text-slate">Nothing is booked or requested yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {plan.entries.map((e) => (
                  <Entry key={e.id} patientId={patientId} entry={e} tours={plan.tourismCleared} />
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </Loaded>
  );
}
