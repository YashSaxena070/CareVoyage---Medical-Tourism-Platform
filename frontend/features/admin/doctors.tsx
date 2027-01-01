"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { DemoTag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { ApiTable, Stacked } from "@/components/workspace/data-table";
import { Notice, PageHead } from "@/components/workspace/page";
import { Loaded, PageSkeleton } from "@/components/workspace/state";
import { DoctorForm } from "@/features/profiles/doctor-form";
import { DoctorProfile } from "@/features/profiles/doctor-profile";
import { PROFILE_STATES, ProfileState } from "@/features/profiles/shared";
import { useApi } from "@/hooks/use-api";
import { useUrlState } from "@/hooks/use-url-state";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";
import type { DoctorProfileView, HospitalProfileView, PageResponse } from "@/types/api";
import { ProfileDecision } from "./decisions";

/** Every hospital, also those that are not public yet. */
export function useAllHospitals() {
  const { data } = useApi<PageResponse<HospitalProfileView>>("/admin/hospitals", { params: { size: 100 } });
  return (data?.items ?? []).map((h) => ({ value: h.id, label: `${h.name}, ${h.city}` }));
}

export function DoctorTable({ hospitalId }: { hospitalId?: string }) {
  const hospitals = useAllHospitals();
  return (
    <>
      {hospitalId && (
        <div className="mb-5 flex justify-end">
          <Button asChild>
            <Link href={`/admin/doctors/new?hospital=${hospitalId}`}>Add a doctor</Link>
          </Button>
        </div>
      )}
      <ApiTable<DoctorProfileView>
        path="/admin/doctors"
        label="Doctors"
        search={hospitalId ? undefined : "Name"}
        fixed={hospitalId ? { hospitalId } : undefined}
        filters={
          hospitalId
            ? undefined
            : [
                { name: "status", label: "Status", all: "Every status", options: PROFILE_STATES },
                { name: "hospitalId", label: "Hospital", all: "Every hospital", options: hospitals },
              ]
        }
        href={(d) => `/admin/doctors/${d.id}`}
        empty="No doctor matches"
        columns={[
          { head: "Doctor", cell: (d) => d.fullName },
          { head: hospitalId ? "Position" : "Hospital", cell: (d) => (hospitalId ? d.headline : <Stacked main={d.hospitalName} sub={d.headline} />) },
          { head: "Status", cell: (d) => <Stacked main={<ProfileState status={d.status} />} sub={d.featured && "On the first page"} />, className: "whitespace-nowrap" },
          { head: "Account", cell: (d) => d.accountEmail ?? "–" },
          { head: "Fee", end: true, cell: (d) => <Stacked main={inr(d.consultationFeeInr)} sub={`${d.consultationMinutes} min`} /> },
        ]}
      />
    </>
  );
}

export const AdminDoctors = () => (
  <>
    <PageHead title="Doctors" text="Every doctor of every hospital, also those that the website does not show.">
      <Button asChild>
        <Link href="/admin/doctors/new">Add a doctor</Link>
      </Button>
    </PageHead>
    <DoctorTable />
  </>
);

export function NewDoctorProfile() {
  const id = useId();
  const router = useRouter();
  const url = useUrlState();
  const hospital = url.get("hospital");
  const hospitals = useAllHospitals();
  return (
    <>
      <PageHead back={{ href: "/admin/doctors", label: "All doctors" }} title="Add a doctor" text="The profile starts as a draft. Review it before it becomes public." />
      <div className="mb-6 max-w-md">
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
          Hospital
        </label>
        <NativeSelect id={id} className="w-full" value={hospital} onChange={(e) => url.set({ hospital: e.target.value })}>
          <NativeSelectOption value="">Choose a hospital</NativeSelectOption>
          {hospitals.map((h) => (
            <NativeSelectOption key={h.value} value={h.value}>
              {h.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {hospital ? (
        <DoctorForm admin save={(v) => api.post<DoctorProfileView>(`/admin/hospitals/${hospital}/doctors`, v)} onDone={(d) => router.push(`/admin/doctors/${d.id}`)} />
      ) : (
        <Notice>Choose the hospital first. Every doctor belongs to one.</Notice>
      )}
    </>
  );
}

export function EditDoctorProfile({ id }: { id: string }) {
  const router = useRouter();
  const back = `/admin/doctors/${id}`;
  const query = useApi<DoctorProfileView>(`/admin/doctors/${id}`);
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(d) => (
        <>
          <PageHead back={{ href: back, label: d.fullName }} title="Edit the profile" text={d.hospitalName} />
          <DoctorForm
            admin
            doctor={d}
            save={(v) => api.put<DoctorProfileView>(`/admin/doctors/${id}`, v)}
            onDone={() => router.push(back)}
            extra={
              <Button asChild variant="ghost">
                <Link href={back}>Cancel</Link>
              </Button>
            }
          />
        </>
      )}
    </Loaded>
  );
}

export function AdminDoctor({ id }: { id: string }) {
  const query = useApi<DoctorProfileView>(`/admin/doctors/${id}`);
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(d) => (
        <>
          <PageHead
            back={{ href: "/admin/doctors", label: "All doctors" }}
            title={d.fullName}
            text={
              <span className="flex flex-wrap items-center gap-3">
                <span>
                  {d.headline} ·{" "}
                  <Link href={`/admin/hospitals/${d.hospitalId}`} className="font-medium text-brand-700 hover:underline">
                    {d.hospitalName}
                  </Link>
                </span>
                {d.demo && <DemoTag>Fictional</DemoTag>}
              </span>
            }
          >
            {d.status === "VERIFIED" && (
              <Button asChild variant="ghost">
                <a href={`/doctors/${d.slug}`} target="_blank" rel="noreferrer">
                  See it on the website
                </a>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href={`/admin/doctors/${id}/edit`}>Edit the profile</Link>
            </Button>
          </PageHead>
          <div className="space-y-6">
            <ProfileDecision path={`/admin/doctors/${id}`} name={d.fullName} kind="doctor" status={d.status} reason={d.statusReason} />
            <DoctorProfile
              doctor={d}
              account={
                <Link href={`/admin/users/new?role=DOCTOR&doctor=${d.id}`} className="font-medium text-brand-700 hover:underline">
                  Create one
                </Link>
              }
            />
          </div>
        </>
      )}
    </Loaded>
  );
}
