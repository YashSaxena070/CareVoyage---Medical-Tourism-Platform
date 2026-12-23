"use client";

import type { ReactNode } from "react";
import { ActionForm } from "@/components/form/action-form";
import { ChecksField } from "@/components/form/choices";
import { CheckboxField, TextareaField, TextField } from "@/components/form/fields";
import { FormGroup, Panel } from "@/components/workspace/page";
import { useMessages } from "@/i18n/client";
import { languageOptions, SPOKEN_LANGUAGES } from "@/lib/labels";
import type { DoctorProfileView, DoctorRequest } from "@/types/api";
import { doctorSchema } from "@/validations/staff";
import { useSpecialtyOptions } from "./shared";

interface Props {
  doctor?: DoctorProfileView;
  save: (request: DoctorRequest) => Promise<DoctorProfileView>;
  onDone: (doctor: DoctorProfileView) => void;
  /** Only administrators decide what the home page shows. */
  admin?: boolean;
  extra?: ReactNode;
}

export function DoctorForm({ doctor: d, save, onDone, admin, extra }: Props) {
  const { errors } = useMessages("common");
  const specialties = useSpecialtyOptions();
  return (
    <Panel>
      <ActionForm
        schema={doctorSchema(errors)}
        values={{
          fullName: d?.fullName ?? "",
          headline: d?.headline ?? "",
          bio: d?.bio ?? "",
          qualifications: d?.qualifications.join("\n") ?? "",
          registrationCouncil: d?.registrationCouncil ?? "",
          registrationNumber: d?.registrationNumber ?? "",
          yearsExperience: d ? String(d.yearsExperience) : "",
          languages: d?.languages ?? ["en"],
          consultationFeeInr: d ? String(d.consultationFeeInr) : "",
          consultationMinutes: d ? String(d.consultationMinutes) : "30",
          specialtySlugs: d?.specialtySlugs ?? [],
          featured: d?.featured ?? false,
        }}
        onSubmit={({ featured, ...v }) => save({ ...v, featured: admin ? featured : null })}
        submit="Save"
        done="The profile was saved"
        onDone={onDone}
        extra={extra}
        className="space-y-7"
      >
        {({ control }) => (
          <>
            <FormGroup title="Person" text="Patients see this at the top of the profile.">
              <TextField control={control} name="fullName" label="Name with title" placeholder="Dr First Last" maxLength={160} />
              <TextField control={control} name="headline" label="Position" placeholder="Senior consultant, joint replacement" maxLength={200} />
              <TextareaField control={control} name="bio" label="About the doctor" className="sm:col-span-2" rows={6} maxLength={4000} />
            </FormGroup>
            <FormGroup title="Credentials" text="An administrator compares these details with the medical register.">
              <TextField control={control} name="registrationCouncil" label="Medical council" maxLength={160} />
              <TextField control={control} name="registrationNumber" label="Registration number" maxLength={80} />
              <TextareaField control={control} name="qualifications" label="Qualifications" hint="One per line" rows={4} className="sm:col-span-2" />
              <TextField control={control} name="yearsExperience" label="Years of experience" inputMode="numeric" />
            </FormGroup>
            <FormGroup title="Specialties">
              <ChecksField control={control} name="specialtySlugs" label="Fields the doctor works in" options={specialties} className="lg:grid-cols-3" />
            </FormGroup>
            <FormGroup title="Consultations">
              <TextField control={control} name="consultationFeeInr" label="Fee in rupees" inputMode="decimal" />
              <TextField control={control} name="consultationMinutes" label="Length in minutes" inputMode="numeric" />
              <ChecksField control={control} name="languages" label="Languages the doctor speaks with patients" options={languageOptions(SPOKEN_LANGUAGES)} className="grid-cols-2 lg:grid-cols-4" />
            </FormGroup>
            {admin && (
              <FormGroup title="Website">
                <CheckboxField control={control} name="featured" label="Show this doctor on the home page" className="sm:col-span-2" />
              </FormGroup>
            )}
          </>
        )}
      </ActionForm>
    </Panel>
  );
}
