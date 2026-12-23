"use client";

import { ActionButton, FormDialog } from "@/components/form/action-form";
import { TextareaField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Filters } from "@/components/workspace/data-table";
import { Details, PageHead } from "@/components/workspace/page";
import { Empty, Loaded } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { KIND_ICONS } from "@/features/agency/travel";
import { useApi } from "@/hooks/use-api";
import { useUrlState } from "@/hooks/use-url-state";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { dateTime, inr } from "@/lib/format";
import type { BookingStatus, PartnerBooking } from "@/types/api";
import { bookingStatusSchema, driverSchema } from "@/validations/agency";
import { INDIA } from "@/validations/common";

const statusPath = (b: PartnerBooking) => `/travel-partner/bookings/${b.kind}/${b.id}/status`;

function AnswerDialog({ booking: b, status, label }: { booking: PartnerBooking; status: BookingStatus; label: string }) {
  const { errors, optional } = useMessages("common");
  const confirm = status === "CONFIRMED";
  return (
    <FormDialog
      trigger={<Button variant={confirm ? "default" : "ghost"}>{label}</Button>}
      title={confirm ? `Confirm: ${b.label}` : `Cancel: ${b.label}`}
      text={confirm ? "The patient and the agency are informed." : "The agency is informed and looks for another solution."}
      schema={bookingStatusSchema(errors)}
      values={{ status, confirmationCode: b.confirmationCode ?? "", note: "" }}
      onSubmit={(v) => api.put(statusPath(b), v)}
      submit={label}
      danger={!confirm}
      done={confirm ? "The booking is confirmed" : "The agency was informed"}
    >
      {({ control }) => (
        <>
          {confirm && b.kind !== "TRANSPORT" && <TextField control={control} name="confirmationCode" label="Booking code" optional={optional} maxLength={80} />}
          <TextareaField control={control} name="note" label={confirm ? "Note for the agency" : "Why is it not possible?"} optional={confirm ? optional : undefined} rows={3} maxLength={400} />
        </>
      )}
    </FormDialog>
  );
}

function DriverDialog({ booking: b }: { booking: PartnerBooking }) {
  const { errors } = useMessages("common");
  return (
    <FormDialog
      trigger={<Button variant={b.driverName ? "outline" : "default"}>{b.driverName ? "Change the driver" : "Name a driver"}</Button>}
      title="Driver"
      text="The patient sees the name, the phone number and the car."
      schema={driverSchema(errors)}
      values={{ driverName: b.driverName ?? "", driverPhone: b.driverPhone ?? "", vehicle: b.vehicle ?? "" }}
      onSubmit={(v) => api.put(`/travel-partner/transport/${b.id}/driver`, v)}
      submit="Save"
      done="The driver was saved"
    >
      {({ control }) => (
        <>
          <TextField control={control} name="driverName" label="Name" maxLength={160} />
          <TextField control={control} name="driverPhone" type="tel" label="Phone" maxLength={32} />
          <TextField control={control} name="vehicle" label="Car and number plate" maxLength={120} />
        </>
      )}
    </FormDialog>
  );
}

function Actions({ booking: b }: { booking: PartnerBooking }) {
  const move = (status: BookingStatus) => () => api.put(statusPath(b), { status });
  const driver = b.kind === "TRANSPORT" && (b.status === "REQUESTED" || b.status === "CONFIRMED");
  return (
    <>
      {b.status === "REQUESTED" && <AnswerDialog booking={b} status="CONFIRMED" label="Confirm" />}
      {driver && <DriverDialog booking={b} />}
      {b.status === "CONFIRMED" && (
        <ActionButton variant="outline" run={move("IN_PROGRESS")} done="The booking is under way">
          {b.kind === "STAY" ? "Guest has arrived" : "Start"}
        </ActionButton>
      )}
      {(b.status === "CONFIRMED" || b.status === "IN_PROGRESS") && (
        <ActionButton variant={b.status === "IN_PROGRESS" ? "default" : "outline"} run={move("COMPLETED")} done="The booking is completed">
          Mark as completed
        </ActionButton>
      )}
      {(b.status === "REQUESTED" || b.status === "CONFIRMED") && <AnswerDialog booking={b} status="CANCELLED" label={b.status === "REQUESTED" ? "Decline" : "Cancel the booking"} />}
    </>
  );
}

function Booking({ booking: b }: { booking: PartnerBooking }) {
  const when = useWhen();
  const Icon = KIND_ICONS[b.kind];
  return (
    <article className="rounded-xl border border-line bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="flex gap-4">
          <Icon className="mt-1 size-5 shrink-0 text-teal-600" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-semibold">{b.checkIn ? `${when.date(b.checkIn)} to ${when.date(b.checkOut)}` : b.startsAt ? dateTime(b.startsAt, "en", INDIA) : "No date yet"}</h2>
            <p className="mt-0.5 text-slate">{b.label}</p>
          </div>
        </div>
        <Status value={b.status} label={b.status === "REQUESTED" ? "Waiting for your answer" : undefined} />
      </div>
      <Details
        className="mt-5"
        items={[
          ["Guest", b.guestName],
          [
            "Phone",
            b.guestPhone && (
              <a href={`tel:${b.guestPhone.replace(/[^+\d]/g, "")}`} className="text-teal-700 hover:underline">
                {b.guestPhone}
              </a>
            ),
          ],
          ["From", b.fromPlace],
          [b.kind === "STAY" ? "Place" : "To", b.toPlace],
          ["Flight", b.flightNumber],
          [b.kind === "STAY" ? "Guests" : "Passengers", b.guests],
          ["Wheelchair", b.wheelchair && (b.kind === "STAY" ? "Place without steps" : "The car must take a wheelchair")],
          ["Driver", b.driverName && [b.driverName, b.driverPhone].filter(Boolean).join(", ")],
          ["Car", b.vehicle],
          ["Booking code", b.confirmationCode],
          ["Agreed cost", !!b.amountInr && inr(b.amountInr)],
        ]}
      />
      {b.detail && <p className="mt-4 max-w-3xl leading-7 whitespace-pre-line">{b.detail}</p>}
      <div className="mt-5 flex flex-wrap gap-2 empty:hidden">
        <Actions booking={b} />
      </div>
    </article>
  );
}

export function PartnerBookings() {
  const all = useUrlState().get("show") === "all";
  const query = useApi<PartnerBooking[]>("/travel-partner/bookings", { params: { open: !all }, refresh: 60_000 });
  return (
    <>
      <PageHead title="Bookings" text="Rides, stays and services that the agency gave to you. All times are the time in India." />
      <Filters filters={[{ name: "show", label: "Show", all: "Open bookings", options: [{ value: "all", label: "All bookings" }] }]} />
      <Loaded query={query}>
        {(bookings) =>
          bookings.length === 0 ? (
            <Empty title={all ? "No bookings yet" : "No open bookings"} text="You get an email when the agency assigns a booking to you." />
          ) : (
            <div className="space-y-5">
              {bookings.map((b) => (
                <Booking key={b.id} booking={b} />
              ))}
            </div>
          )
        }
      </Loaded>
    </>
  );
}
