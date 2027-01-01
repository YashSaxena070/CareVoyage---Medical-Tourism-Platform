"use client";

import { useRef, useState } from "react";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import type { ComboboxOption } from "@/components/combobox";
import { ActionButton, ReasonDialog } from "@/components/form/action-form";
import { ComboboxField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Status } from "@/components/workspace/status";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import type { AgencyPatientRow, DocumentReviewStatus, DocumentView, HospitalCard, JourneyStage, JourneyStatus, PageResponse, PartnerView, TeamMember, VerificationStatus } from "@/types/api";

/** The way of a patient, with what the agency does at each stop. */
export const STAGES: Record<JourneyStage, { title: string; text: string }> = {
  REGISTRATION: { title: "Registration", text: "The email address is not confirmed yet." },
  IDENTITY_VERIFICATION: { title: "Identity check", text: "Check the identity before a hospital receives any records." },
  MEDICAL_DOCUMENT_COLLECTION: { title: "Medical documents", text: "Help the patient to send an inquiry with all reports." },
  DOCUMENT_REVIEW: { title: "Document review", text: "Check the documents and suggest suitable hospitals." },
  HOSPITAL_REFERRAL: { title: "Hospital review", text: "A hospital reads the case and names a doctor." },
  DOCTOR_CONSULTATION: { title: "Consultation", text: "The doctor speaks with the patient by video." },
  TREATMENT_QUOTATION: { title: "Quotation", text: "The hospital prepares the costs after the assessment of the doctor." },
  QUOTATION_APPROVAL: { title: "Decision of the patient", text: "The patient compares the offers of the hospitals." },
  PAYMENT: { title: "Payment", text: "The patient chose a hospital. Send the invoice for the agency fee." },
  TRAVEL_PLANNING: { title: "Travel planning", text: "Arrange visa papers, the ride from the airport and a place to stay." },
  ARRIVAL: { title: "Arrival", text: "The patient is in India." },
  HOSPITAL_ADMISSION: { title: "Admission", text: "The hospital has admitted the patient." },
  TREATMENT: { title: "Treatment", text: "The hospital looks after the patient. Stay in touch with the family." },
  DISCHARGE: { title: "Discharge", text: "Plan the way home and the first follow-up." },
  POST_TREATMENT_FOLLOWUP: { title: "Follow-up", text: "Ask how the patient recovers." },
  COMPLETED: { title: "Completed", text: "Nothing is left to do." },
};
export const STAGE_OPTIONS = (Object.keys(STAGES) as JourneyStage[]).map((value) => ({ value, label: STAGES[value].title }));

export const JOURNEY: Record<JourneyStatus, string> = { PENDING: "Not started", IN_PROGRESS: "In progress", ON_HOLD: "On hold", COMPLETED: "Completed", CANCELLED: "Cancelled" };
export const JOURNEY_OPTIONS = (Object.keys(JOURNEY) as JourneyStatus[]).map((value) => ({ value, label: JOURNEY[value] }));
export const JourneyState = ({ status }: { status: JourneyStatus }) => <Status value={status} label={JOURNEY[status]} />;

const IDENTITY: Record<VerificationStatus, string> = {
  NOT_SUBMITTED: "Not started",
  PENDING: "Waiting for a check",
  UNDER_REVIEW: "In review",
  VERIFIED: "Verified",
  REJECTED: "Rejected",
  RESUBMISSION_REQUIRED: "New documents needed",
};
export const IDENTITY_OPTIONS = (Object.keys(IDENTITY) as VerificationStatus[]).map((value) => ({ value, label: IDENTITY[value] }));
export const IdentityState = ({ status }: { status: VerificationStatus }) => <Status value={status} label={IDENTITY[status]} />;

/** Hospitals only receive papers that the agency has accepted. It checks whether they are readable and complete, never what they mean. */
export function ReviewButtons({ document: d }: { document: DocumentView }) {
  if (!d.uploadedByPatient || d.category === "IDENTITY" || d.replaced) return null;
  const decide = (status: DocumentReviewStatus, reason?: string) => api.post<DocumentView>(`/agency/documents/${d.id}/review`, { status, reason });
  return (
    <>
      {d.reviewStatus !== "APPROVED" && (
        <ActionButton size="sm" variant={d.reviewStatus === "PENDING" ? "default" : "ghost"} aria-label={`Accept ${d.filename}`} run={() => decide("APPROVED")} done="The document was accepted">
          Accept
        </ActionButton>
      )}
      {d.reviewStatus !== "REJECTED" && (
        <ReasonDialog
          trigger={
            <Button size="sm" variant="ghost" aria-label={`Send back: ${d.filename}`}>
              Send back
            </Button>
          }
          title="Ask for a better version"
          text={`${d.filename}. The patient reads your words and can upload a new version.`}
          label="What has to be better?"
          submit="Send back"
          onSubmit={(reason) => decide("REJECTED", reason)}
          done="The patient was informed"
        />
      )}
    </>
  );
}

interface PatientFieldProps<T extends FieldValues> {
  // The output type of a form does not matter to a single field
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: Control<T, any, any>;
  name: FieldPath<T>;
  label?: string;
  optional?: string;
  /** The patient of an existing record, who may not be among the first results. */
  initial?: ComboboxOption;
}

/** Finds a patient by name or number while typing. */
export function PatientField<T extends FieldValues>({ control, name, label = "Patient", optional, initial }: PatientFieldProps<T>) {
  const [q, setQ] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const query = useApi<PageResponse<AgencyPatientRow>>("/agency/patients", { params: { q, size: 20 } });
  return (
    <ComboboxField
      control={control}
      name={name}
      label={label}
      optional={optional}
      placeholder="Choose a patient"
      search="Name, email, patient or case number"
      empty={query.isFetching ? "Searching" : "No patient matches"}
      options={(query.data?.items ?? []).map((p) => ({ value: p.id, label: p.fullName, hint: p.patientNumber }))}
      known={initial}
      onSearch={(text) => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setQ(text.trim()), 250);
      }}
    />
  );
}

export function useTeamOptions() {
  const { data } = useApi<TeamMember[]>("/agency/team");
  return (data ?? []).map((m) => ({ value: m.userId, label: m.fullName }));
}

export function usePartnerOptions() {
  const { data } = useApi<PartnerView[]>("/agency/travel-partners");
  return (data ?? []).filter((p) => p.active).map((p) => ({ value: p.id, label: `${p.companyName}, ${p.cities.join(", ")}` }));
}

/** Verified hospitals. Undefined until they are loaded. */
export function useHospitals(treatment?: string) {
  return useApi<PageResponse<HospitalCard>>("/public/hospitals", { params: { size: 50, treatment } }).data?.items;
}
