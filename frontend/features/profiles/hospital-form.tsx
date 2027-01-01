"use client";

import type { ReactNode } from "react";
import { ActionForm } from "@/components/form/action-form";
import { ChecksField } from "@/components/form/choices";
import { CheckboxField, TextareaField, TextField } from "@/components/form/fields";
import { PositionField } from "@/components/map/position-field";
import { FormGroup, Panel } from "@/components/workspace/page";
import { useMessages } from "@/i18n/client";
import { languageOptions, SPOKEN_LANGUAGES } from "@/lib/labels";
import type { HospitalProfileView, HospitalRequest } from "@/types/api";
import { writePosition } from "@/validations/common";
import { hospitalSchema } from "@/validations/staff";
import { useSpecialtyOptions } from "./shared";

interface Props {
  hospital?: HospitalProfileView;
  save: (request: HospitalRequest) => Promise<HospitalProfileView>;
  onDone?: (hospital: HospitalProfileView) => void;
  admin?: boolean;
  extra?: ReactNode;
}

const typed = (value: number | null | undefined) => (value == null ? "" : String(value));

export function HospitalForm({ hospital: h, save, onDone, admin, extra }: Props) {
  const { errors, optional } = useMessages("common");
  const specialties = useSpecialtyOptions();
  return (
    <Panel>
      <ActionForm
        schema={hospitalSchema(errors)}
        values={{
          name: h?.name ?? "",
          city: h?.city ?? "",
          state: h?.state ?? "",
          address: h?.address ?? "",
          summary: h?.summary ?? "",
          description: h?.description ?? "",
          contactEmail: h?.contactEmail ?? "",
          contactPhone: h?.contactPhone ?? "",
          website: h?.website ?? "",
          establishedYear: typed(h?.establishedYear),
          bedCount: typed(h?.bedCount),
          nearestAirport: h?.nearestAirport ?? "",
          airportDistanceKm: typed(h?.airportDistanceKm),
          facilities: h?.facilities.join("\n") ?? "",
          languages: h?.languages ?? ["en"],
          specialtySlugs: h?.specialtySlugs ?? [],
          featured: h?.featured ?? false,
          position: writePosition(h?.position),
        }}
        onSubmit={({ featured, ...v }) => save({ ...v, website: v.website || null, nearestAirport: v.nearestAirport || null, featured: admin ? featured : null })}
        submit="Save"
        done="The profile was saved"
        onDone={onDone}
        extra={extra}
        className="space-y-7"
      >
        {({ control }) => (
          <>
            <FormGroup title="Hospital" text="Patients see this on the website.">
              <TextField control={control} name="name" label="Name" className="sm:col-span-2" maxLength={180} />
              <TextareaField control={control} name="summary" label="In one or two sentences" className="sm:col-span-2" rows={2} maxLength={400} />
              <TextareaField control={control} name="description" label="Description" className="sm:col-span-2" rows={7} maxLength={6000} />
              <TextField control={control} name="establishedYear" label="Founded in" optional={optional} inputMode="numeric" />
              <TextField control={control} name="bedCount" label="Number of beds" optional={optional} inputMode="numeric" />
            </FormGroup>
            <FormGroup title="Location">
              <TextField control={control} name="address" label="Address" className="sm:col-span-2" maxLength={300} />
              <TextField control={control} name="city" label="City" maxLength={80} />
              <TextField control={control} name="state" label="State" maxLength={80} />
              <TextField control={control} name="nearestAirport" label="Nearest airport" optional={optional} maxLength={120} />
              <TextField control={control} name="airportDistanceKm" label="Distance to the airport in km" optional={optional} inputMode="numeric" />
              <PositionField control={control} name="position" kind="HOSPITAL" className="sm:col-span-2" />
            </FormGroup>
            <FormGroup title="Contact" text="Used by the agency.">
              <TextField control={control} name="contactEmail" type="email" label="Email" />
              <TextField control={control} name="contactPhone" type="tel" label="Phone" maxLength={32} />
              <TextField control={control} name="website" type="url" label="Website" optional={optional} className="sm:col-span-2" placeholder="https://" maxLength={300} />
            </FormGroup>
            <FormGroup title="Services">
              <ChecksField control={control} name="specialtySlugs" label="Specialties" options={specialties} className="lg:grid-cols-3" />
              <TextareaField control={control} name="facilities" label="Facilities" optional={optional} hint="One per line" className="sm:col-span-2" rows={6} />
              <ChecksField control={control} name="languages" label="Languages spoken by the staff" options={languageOptions(SPOKEN_LANGUAGES)} className="grid-cols-2 lg:grid-cols-4" />
            </FormGroup>
            {admin && (
              <FormGroup title="Website">
                <CheckboxField control={control} name="featured" label="Show this hospital on the home page" className="sm:col-span-2" />
              </FormGroup>
            )}
          </>
        )}
      </ActionForm>
    </Panel>
  );
}
