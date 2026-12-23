"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWatch, type Control } from "react-hook-form";
import { ActionForm, ConfirmButton, FormDialog } from "@/components/form/action-form";
import { ChecksField, ChoiceField } from "@/components/form/choices";
import { ComboboxField, SelectField, TextareaField, TextField } from "@/components/form/fields";
import { DemoTag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { ApiTable, RowActions, Stacked } from "@/components/workspace/data-table";
import { FormGroup, PageHead, Panel } from "@/components/workspace/page";
import { useAccount } from "@/components/workspace/session";
import { Loaded, PageSkeleton } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { useApi } from "@/hooks/use-api";
import { useUrlState } from "@/hooks/use-url-state";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { languageOptions, SPOKEN_LANGUAGES, staffOptions } from "@/lib/labels";
import { ROLE_NAMES } from "@/lib/roles";
import type { CreateStaffRequest, DoctorProfileView, PageResponse, RoleCode, UserStatus, UserView } from "@/types/api";
import { accountStatusSchema, staffSchema } from "@/validations/admin";
import { useAllHospitals } from "./doctors";

const STATES: Record<UserStatus, { label: string; hint: string }> = {
  PENDING_EMAIL: { label: "Email not confirmed", hint: "" },
  ACTIVE: { label: "Active", hint: "The person can sign in." },
  SUSPENDED: { label: "Suspended", hint: "The person is signed out everywhere and cannot sign in for now." },
  CLOSED: { label: "Closed", hint: "For people who left. The person is signed out everywhere." },
};
const TONES: Partial<Record<UserStatus, "quiet">> = { CLOSED: "quiet" };
const STATUS_CHOICES = (["ACTIVE", "SUSPENDED", "CLOSED"] as const).map((value) => ({ value, ...STATES[value] }));

function StatusDialog({ user: u }: { user: UserView }) {
  const { errors } = useMessages("common");
  return (
    <FormDialog
      trigger={
        <Button variant="outline" size="sm" aria-label={`Change status: ${u.fullName}`}>
          Change status
        </Button>
      }
      title={u.fullName}
      text={`${ROLE_NAMES[u.role]}, ${u.email}`}
      schema={accountStatusSchema(errors, u.status)}
      values={{ status: u.status === "PENDING_EMAIL" ? "" : (u.status as string), reason: "" }}
      onSubmit={(v) => api.put<UserView>(`/admin/users/${u.id}/status`, v)}
      submit="Save"
      done="The status was changed"
    >
      {({ control }) => (
        <>
          <ChoiceField control={control} name="status" label="Status" options={STATUS_CHOICES.filter((o) => u.status !== "PENDING_EMAIL" || o.value !== "ACTIVE")} />
          <TextareaField control={control} name="reason" label="Reason" hint="Only colleagues see it, in the audit trail." rows={2} maxLength={400} />
        </>
      )}
    </FormDialog>
  );
}

export function Users() {
  const account = useAccount();
  const when = useWhen();
  return (
    <>
      <PageHead title="Users" text="Patients register themselves. Everybody else receives an invitation from an administrator.">
        <Button asChild>
          <Link href="/admin/users/new">Invite a colleague</Link>
        </Button>
      </PageHead>
      <ApiTable<UserView>
        path="/admin/users"
        label="Users"
        search="Name or email"
        filters={[
          { name: "role", label: "Role", all: "Every role", options: Object.entries(ROLE_NAMES).map(([value, label]) => ({ value, label })) },
          { name: "status", label: "Status", all: "Every status", options: Object.entries(STATES).map(([value, { label }]) => ({ value, label })) },
        ]}
        empty="No account matches"
        columns={[
          {
            head: "Name",
            cell: (u) => (
              <Stacked
                main={<span className="font-semibold text-navy-950">{u.fullName}</span>}
                sub={
                  <span className="flex flex-wrap items-center gap-2">
                    {u.email}
                    {u.demo && <DemoTag>Demo</DemoTag>}
                  </span>
                }
              />
            ),
          },
          { head: "Role", cell: (u) => ROLE_NAMES[u.role] },
          { head: "Status", cell: (u) => <Status value={u.status} label={STATES[u.status].label} tone={TONES[u.status]} />, className: "whitespace-nowrap" },
          { head: "Second step", cell: (u) => (u.mfaEnabled ? "On" : "Off") },
          { head: "Last sign-in", cell: (u) => (u.lastLoginAt ? when.dateTime(u.lastLoginAt) : "Never"), className: "whitespace-nowrap" },
          {
            head: "Action",
            end: true,
            cell: (u) =>
              u.id === account.id ? (
                <span className="text-slate">Your account</span>
              ) : (
                <RowActions>
                  {u.mfaEnabled && (
                    <ConfirmButton
                      trigger={
                        <Button variant="ghost" size="sm">
                          Reset second step
                        </Button>
                      }
                      title={`Reset the second step of ${u.fullName}?`}
                      text="Do this only after you have spoken with the person. The authenticator app stops working for this account, and the person is signed out everywhere."
                      confirm="Reset"
                      danger
                      onConfirm={() => api.post(`/admin/users/${u.id}/reset-mfa`)}
                      done="The second step was reset"
                    />
                  )}
                  <StatusDialog user={u} />
                </RowActions>
              ),
          },
        ]}
      />
    </>
  );
}

const STAFF: { value: Exclude<RoleCode, "PATIENT">; hint: string }[] = [
  { value: "AGENCY_COORDINATOR", hint: "Looks after patients from the first question to the follow-up" },
  { value: "HOSPITAL_ADMIN", hint: "Answers cases and writes quotations for one hospital" },
  { value: "DOCTOR", hint: "Reads cases that patients shared, and holds consultations" },
  { value: "TRAVEL_PARTNER", hint: "Confirms rides and places to stay, never sees medical records" },
  { value: "SUPER_ADMIN", hint: "Approves profiles, manages accounts, money and settings" },
];
const SERVICES = ["TRANSPORT", "STAY", "FLIGHT", "VISA", "SIM_CARD", "TRANSLATION", "TOURISM"];

interface Values {
  role: Exclude<RoleCode, "PATIENT">;
  fullName: string;
  email: string;
  phone: string;
  hospitalId: string;
  doctorId: string;
  languages: string[];
  maxActivePatients: string;
  companyName: string;
  cities: string;
  services: string[];
}

// The output type of the form does not matter to a group of fields
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function RoleFields({ control, doctors }: { control: Control<Values, any, any>; doctors: DoctorProfileView[] }) {
  const role = useWatch({ control, name: "role" });
  const hospitals = useAllHospitals();
  if (role === "HOSPITAL_ADMIN") {
    return (
      <FormGroup title="Hospital" text="The person sees only the cases of this hospital.">
        <SelectField control={control} name="hospitalId" label="Hospital" placeholder="Choose a hospital" options={hospitals} className="sm:col-span-2" />
      </FormGroup>
    );
  }
  if (role === "DOCTOR") {
    return (
      <FormGroup title="Doctor" text="Every doctor needs a profile first. The list shows profiles without an account.">
        <ComboboxField
          control={control}
          name="doctorId"
          label="Profile of the doctor"
          placeholder="Choose a doctor"
          search="Name or hospital"
          empty="No doctor matches"
          options={doctors.map((d) => ({ value: d.id, label: d.fullName, hint: d.hospitalName }))}
          className="sm:col-span-2"
        />
      </FormGroup>
    );
  }
  if (role === "AGENCY_COORDINATOR") {
    return (
      <FormGroup title="Work" text="New patients go to the coordinator who speaks their language and has the most room.">
        <TextField control={control} name="maxActivePatients" label="Patients at the same time, at most" inputMode="numeric" />
        <ChecksField control={control} name="languages" label="Languages" options={languageOptions(SPOKEN_LANGUAGES)} className="sm:grid-cols-3" />
      </FormGroup>
    );
  }
  if (role === "TRAVEL_PARTNER") {
    return (
      <FormGroup title="Company" text="Coordinators see this when they arrange a journey.">
        <TextField control={control} name="companyName" label="Name of the company" maxLength={180} className="sm:col-span-2" />
        <TextareaField control={control} name="cities" label="Cities" hint="One city per line" rows={4} className="sm:col-span-2" />
        <ChecksField control={control} name="services" label="Services" options={staffOptions(SERVICES)} />
      </FormGroup>
    );
  }
  return null;
}

export function NewUser() {
  const { errors, optional } = useMessages("common");
  const router = useRouter();
  const url = useUrlState();
  const query = useApi<PageResponse<DoctorProfileView>>("/admin/doctors", { params: { size: 100 } });
  return (
    <>
      <PageHead back={{ href: "/admin/users", label: "All users" }} title="Invite a colleague" text="The person receives an email with a link and chooses a password. Nobody else ever sees it." />
      <Loaded query={query} skeleton={<PageSkeleton />}>
        {({ items }) => {
          const doctors = items.filter((d) => !d.accountEmail);
          const doctor = doctors.find((d) => d.id === url.get("doctor"));
          const values: Values = {
            role: STAFF.find((r) => r.value === url.get("role"))?.value ?? "AGENCY_COORDINATOR",
            fullName: doctor?.fullName ?? "",
            email: "",
            phone: "",
            hospitalId: url.get("hospital"),
            doctorId: doctor?.id ?? "",
            languages: ["en"],
            maxActivePatients: "25",
            companyName: "",
            cities: "",
            services: ["TRANSPORT"],
          };
          return (
            <Panel>
              <ActionForm
                schema={staffSchema(errors)}
                values={values}
                onSubmit={(v) => {
                  const request: CreateStaffRequest = { role: v.role, fullName: v.fullName, email: v.email, phone: v.phone || null };
                  if (v.role === "HOSPITAL_ADMIN") request.hospitalId = v.hospitalId;
                  if (v.role === "DOCTOR") request.doctorId = v.doctorId;
                  if (v.role === "AGENCY_COORDINATOR") Object.assign(request, { languages: v.languages, maxActivePatients: Number(v.maxActivePatients) });
                  if (v.role === "TRAVEL_PARTNER") Object.assign(request, { companyName: v.companyName, cities: v.cities, services: v.services });
                  return api.post<UserView>("/admin/users", request);
                }}
                submit="Send the invitation"
                done="The invitation was sent"
                onDone={() => router.push("/admin/users")}
                extra={
                  <Button asChild variant="ghost">
                    <Link href="/admin/users">Cancel</Link>
                  </Button>
                }
                className="space-y-7"
              >
                {({ control }) => (
                  <>
                    <FormGroup title="Role" text="It decides what the person can see and do.">
                      <ChoiceField control={control} name="role" label="What does the person do?" options={STAFF.map(({ value, hint }) => ({ value, label: ROLE_NAMES[value], hint }))} />
                    </FormGroup>
                    <FormGroup title="Person">
                      <TextField control={control} name="fullName" label="Full name" maxLength={160} autoComplete="off" className="sm:col-span-2" />
                      <TextField control={control} name="email" type="email" label="Work email" maxLength={254} autoComplete="off" />
                      <TextField control={control} name="phone" type="tel" label="Phone" optional={optional} hint="With the country code" autoComplete="off" />
                    </FormGroup>
                    <RoleFields control={control} doctors={doctors} />
                  </>
                )}
              </ActionForm>
            </Panel>
          );
        }}
      </Loaded>
    </>
  );
}
