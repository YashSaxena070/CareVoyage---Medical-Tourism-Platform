"use client";

import { useState, type ReactElement } from "react";
import { FormDialog } from "@/components/form/action-form";
import { CheckboxField, SelectField, TextareaField, TextField } from "@/components/form/fields";
import { LazyMap } from "@/components/map/place-map";
import { PositionField } from "@/components/map/position-field";
import { Tag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { ApiTable, DataTable, RowActions, Stacked } from "@/components/workspace/data-table";
import { PageHead, Section } from "@/components/workspace/page";
import { Loaded } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { TabLinks, useTab } from "@/components/workspace/tab-links";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { dateTime, inr, kilometres, number } from "@/lib/format";
import { staffLabel } from "@/lib/labels";
import type { AccommodationView, HospitalCard, NearbyHotel, PartnerView, StayType, TravelBoardRow } from "@/types/api";
import { accommodationSchema } from "@/validations/agency";
import { INDIA, writePosition } from "@/validations/common";
import { useHospitals } from "./shared";
import { BOOKING_STATES } from "./travel";

const STAYS: StayType[] = ["HOTEL", "SERVICED_APARTMENT", "GUEST_HOUSE"];
/** The words of OpenStreetMap. */
const KINDS: Record<string, StayType> = { hotel: "HOTEL", apartment: "SERVICED_APARTMENT", guest_house: "GUEST_HOUSE" };

function Bookings() {
  const when = useWhen();
  return (
    <ApiTable<TravelBoardRow>
      path="/agency/travel"
      label="Bookings"
      filters={[{ name: "status", label: "Status", all: "Every status", options: BOOKING_STATES }]}
      rowKey={(b) => b.id}
      href={(b) => `/coordinator/patients/${b.patientId}?tab=travel`}
      empty="No booking matches"
      columns={[
        { head: "Patient", cell: (b) => b.patientName },
        { head: "What", cell: (b) => <Stacked main={b.label} sub={b.requestedByPatient && b.status === "REQUESTED" && "Asked for by the patient"} /> },
        { head: "When (India)", cell: (b) => (b.checkIn ? when.date(b.checkIn) : b.startsAt ? dateTime(b.startsAt, "en", INDIA) : "No date yet") },
        { head: "Where", cell: (b) => b.place ?? "–" },
        { head: "Partner", cell: (b) => b.partnerName ?? "–" },
        { head: "Status", cell: (b) => <Status value={b.status} /> },
      ]}
    />
  );
}

/** A hotel from the map fills in what the map knows. The rate and the comforts have to be asked for. */
function PlaceDialog({ place: a, found, trigger }: { place?: AccommodationView; found?: { hotel: NearbyHotel; hospital: HospitalCard }; trigger: ReactElement }) {
  const { errors, optional } = useMessages("common");
  const labels = useMessages("workspace").stays;
  const hospitals = useHospitals() ?? [];
  return (
    <FormDialog
      wide
      trigger={trigger}
      title={a ? `Change ${a.name}` : "Add a place to stay"}
      text="Patients can choose from these places. Add only places the agency has checked."
      schema={accommodationSchema(errors)}
      values={{
        name: a?.name ?? found?.hotel.name ?? "",
        type: a?.type ?? KINDS[found?.hotel.kind ?? ""] ?? "HOTEL",
        city: a?.city ?? found?.hospital.city ?? "",
        address: a?.address ?? found?.hotel.address ?? "",
        nearHospitalId: a?.nearHospitalId ?? found?.hospital.id ?? "",
        distanceKm: String(a?.distanceKm ?? found?.hotel.distanceKm ?? ""),
        nightlyRateInr: a ? String(a.nightlyRateInr) : "",
        maxGuests: String(a?.maxGuests ?? 2),
        amenities: a?.amenities.join("\n") ?? "",
        wheelchairAccessible: a?.wheelchairAccessible ?? false,
        active: a?.active ?? true,
        position: writePosition(a?.position ?? found?.hotel.position),
      }}
      onSubmit={(v) => (a ? api.put<AccommodationView>(`/agency/accommodations/${a.id}`, v) : api.post<AccommodationView>("/agency/accommodations", v))}
      submit="Save"
      done="The place was saved"
    >
      {({ control }) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField control={control} name="name" label="Name" maxLength={180} />
          <SelectField control={control} name="type" label="Kind" options={STAYS.map((value) => ({ value, label: labels[value] }))} />
          <TextField control={control} name="address" label="Address" maxLength={300} />
          <TextField control={control} name="city" label="City" maxLength={80} />
          <SelectField control={control} name="nearHospitalId" label="Near which hospital?" optional={optional} placeholder="None" options={hospitals.map((h) => ({ value: h.id, label: `${h.name}, ${h.city}` }))} />
          <TextField control={control} name="distanceKm" label="Distance to it in kilometres" optional={optional} inputMode="decimal" />
          <TextField control={control} name="nightlyRateInr" label="Rate per night in rupees" inputMode="decimal" />
          <TextField control={control} name="maxGuests" label="Guests at most" inputMode="numeric" />
          <TextareaField control={control} name="amenities" label="Comforts" optional={optional} hint="One per line" className="sm:col-span-2" rows={4} />
          <CheckboxField control={control} name="wheelchairAccessible" label="No steps, suitable for a wheelchair" />
          <CheckboxField control={control} name="active" label="Offer this place to patients" />
          <PositionField control={control} name="position" kind="STAY" className="sm:col-span-2" />
        </div>
      )}
    </FormDialog>
  );
}

function Places() {
  const labels = useMessages("workspace").stays;
  const query = useApi<AccommodationView[]>("/agency/accommodations");
  return (
    <Section title="Places to stay" action={<PlaceDialog trigger={<Button>Add a place</Button>} />}>
      <Loaded query={query}>
        {(places) => (
          <DataTable
            label="Places to stay"
            rows={places}
            empty="No places yet"
            columns={[
              {
                head: "Place",
                cell: (a) => (
                  <Stacked
                    main={
                      <span className="font-semibold text-ink-950">
                        {a.name} {a.demo && <Tag className="ms-1 font-normal">Demo</Tag>}
                      </span>
                    }
                    sub={labels[a.type]}
                  />
                ),
              },
              { head: "Address", cell: (a) => <Stacked main={a.city} sub={a.address} /> },
              { head: "Near", cell: (a) => (a.nearHospitalName ? <Stacked main={a.nearHospitalName} sub={a.distanceKm != null && kilometres(a.distanceKm)} /> : "–") },
              { head: "Guests", cell: (a) => <Stacked main={`Up to ${a.maxGuests}`} sub={a.wheelchairAccessible && "Without steps"} /> },
              { head: "Offered", cell: (a) => <Status value={a.active ? "ACTIVE" : "INACTIVE"} label={a.active ? "Yes" : "No"} /> },
              { head: "Per night", end: true, cell: (a) => inr(a.nightlyRateInr) },
              {
                head: "Action",
                end: true,
                cell: (a) => (
                  <RowActions>
                    <PlaceDialog
                      place={a}
                      trigger={
                        <Button variant="outline" size="sm" aria-label={`Change ${a.name}`}>
                          Change
                        </Button>
                      }
                    />
                  </RowActions>
                ),
              },
            ]}
          />
        )}
      </Loaded>
    </Section>
  );
}

function Hotels({ hospital }: { hospital: HospitalCard }) {
  const labels = useMessages("workspace").stays;
  const query = useApi<NearbyHotel[]>(`/agency/hospitals/${hospital.id}/nearby-hotels`);
  return (
    <Loaded query={query}>
      {(hotels) => (
        <div className="space-y-6">
          <DataTable
            label={`Hotels near ${hospital.name}`}
            rows={hotels}
            rowKey={(h) => h.mapUrl}
            empty="OpenStreetMap knows no hotel within three kilometres"
            columns={[
              { head: "Number", cell: (h) => number(hotels.indexOf(h) + 1) },
              { head: "Name", cell: (h) => <Stacked main={<span className="font-semibold text-ink-950">{h.name}</span>} sub={labels[KINDS[h.kind] ?? "HOTEL"]} /> },
              { head: "Address", cell: (h) => <Stacked main={h.address ?? "–"} sub={h.phone} /> },
              { head: "Distance", cell: (h) => kilometres(h.distanceKm), className: "whitespace-nowrap" },
              {
                head: "Action",
                end: true,
                cell: (h) => (
                  <RowActions>
                    <Button asChild variant="ghost" size="sm">
                      <a href={h.mapUrl} target="_blank" rel="noopener noreferrer" aria-label={`Details: ${h.name} on OpenStreetMap`}>
                        Details
                      </a>
                    </Button>
                    <PlaceDialog
                      found={{ hotel: h, hospital }}
                      trigger={
                        <Button variant="outline" size="sm" aria-label={`Add ${h.name}`}>
                          Add
                        </Button>
                      }
                    />
                  </RowActions>
                ),
              },
            ]}
          />
          {hotels.length > 0 && <LazyMap places={hotels.map((h) => ({ kind: "STAY", name: h.name, position: h.position }))} />}
        </div>
      )}
    </Loaded>
  );
}

function HotelSearch() {
  const hospitals = useHospitals() ?? [];
  const [chosen, setChosen] = useState("");
  const hospital = hospitals.find((h) => h.id === chosen);
  return (
    <Section title="Find hotels near a hospital" text="From OpenStreetMap, within three kilometres. Call the hotel before you offer it: the map knows neither prices nor free rooms.">
      <div className="space-y-6">
        <NativeSelect aria-label="Hospital" className="w-full max-w-md" value={chosen} onChange={(e) => setChosen(e.target.value)}>
          <NativeSelectOption value="">Choose a hospital</NativeSelectOption>
          {hospitals.map((h) => (
            <NativeSelectOption key={h.id} value={h.id}>
              {h.name}, {h.city}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {hospital && <Hotels key={hospital.id} hospital={hospital} />}
      </div>
    </Section>
  );
}

function Partners() {
  const query = useApi<PartnerView[]>("/agency/travel-partners");
  return (
    <Section title="Travel partners" text="They see the bookings you assign to them: name, phone, places and times. They never see medical records.">
      <Loaded query={query}>
        {(partners) => (
          <DataTable
            label="Travel partners"
            rows={partners}
            empty="No partners yet"
            columns={[
              { head: "Company", cell: (p) => <Stacked main={<span className="font-semibold text-ink-950">{p.companyName}</span>} sub={p.contactName} /> },
              { head: "Cities", cell: (p) => p.cities.join(", ") },
              { head: "Services", cell: (p) => p.services.map(staffLabel).join(", ") },
              { head: "Open bookings", cell: (p) => p.openBookings },
              { head: "Status", cell: (p) => <Status value={p.active ? "ACTIVE" : "INACTIVE"} /> },
            ]}
          />
        )}
      </Loaded>
    </Section>
  );
}

const TABS = [
  { key: "", label: "Bookings" },
  { key: "places", label: "Places to stay" },
  { key: "partners", label: "Travel partners" },
];

export function TravelBoard() {
  const tab = useTab(TABS);
  return (
    <>
      <PageHead title="Travel" text="Flights, visas, rides and places to stay of all patients. Open a booking to change it on the page of the patient." />
      <TabLinks label="Parts of the travel area" tabs={TABS} current={tab} />
      {tab === "places" ? <div className="space-y-12"><Places /><HotelSearch /></div> : tab === "partners" ? <Partners /> : <Bookings />}
    </>
  );
}
