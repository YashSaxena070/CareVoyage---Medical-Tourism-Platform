"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionButton } from "@/components/form/action-form";
import { Button } from "@/components/ui/button";
import { ApiTable, Stacked } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { Loaded, PageSkeleton } from "@/components/workspace/state";
import { Availability } from "@/features/care/slots";
import { DoctorForm } from "@/features/profiles/doctor-form";
import { DoctorProfile } from "@/features/profiles/doctor-profile";
import { ProfileNotice, ProfileState } from "@/features/profiles/shared";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { inr, number } from "@/lib/format";
import type { DoctorProfileView } from "@/types/api";

export function HospitalDoctors() {
  return (
    <>
      <PageHead title="Doctors" text="Only doctors whose credentials were checked can take cases and appear on the website.">
        <Button asChild>
          <Link href="/hospital/doctors/new">Add a doctor</Link>
        </Button>
      </PageHead>
      <ApiTable<DoctorProfileView>
        path="/hospital/doctors"
        label="Doctors"
        search="Name"
        href={(d) => `/hospital/doctors/${d.id}`}
        empty="No doctor matches"
        columns={[
          { head: "Doctor", cell: (d) => d.fullName },
          { head: "Position", cell: (d) => d.headline },
          { head: "Status", cell: (d) => <ProfileState status={d.status} />, className: "whitespace-nowrap" },
          { head: "Fee", end: true, cell: (d) => <Stacked main={inr(d.consultationFeeInr)} sub={`${d.consultationMinutes} min`} /> },
          { head: "Free times", end: true, cell: (d) => (d.status === "VERIFIED" ? number(d.openSlots) : "–") },
        ]}
      />
    </>
  );
}

export function NewDoctor() {
  const router = useRouter();
  return (
    <>
      <PageHead back={{ href: "/hospital/doctors", label: "All doctors" }} title="Add a doctor" text="Save the profile first, then send it for review." />
      <DoctorForm save={(v) => api.post("/hospital/doctors", v)} onDone={(d) => router.push(`/hospital/doctors/${d.id}`)} />
    </>
  );
}

export function EditDoctor({ id }: { id: string }) {
  const router = useRouter();
  const query = useApi<DoctorProfileView>(`/hospital/doctors/${id}`);
  const back = `/hospital/doctors/${id}`;
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(d) => (
        <>
          <PageHead
            back={{ href: back, label: d.fullName }}
            title="Edit the profile"
            text={d.status === "VERIFIED" && "A change of the name, the texts, the credentials or the specialties is checked again. The profile is not public in the meantime."}
          />
          <DoctorForm
            doctor={d}
            save={(v) => api.put(`/hospital/doctors/${id}`, v)}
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

export function HospitalDoctor({ id }: { id: string }) {
  const query = useApi<DoctorProfileView>(`/hospital/doctors/${id}`);
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(d) => (
        <>
          <PageHead back={{ href: "/hospital/doctors", label: "All doctors" }} title={d.fullName} text={d.headline}>
            {(d.status === "DRAFT" || d.status === "REJECTED") && (
              <ActionButton run={() => api.post(`/hospital/doctors/${id}/submit`)} done="The profile was sent for review">
                Send for review
              </ActionButton>
            )}
            <Button asChild variant="outline">
              <Link href={`/hospital/doctors/${id}/edit`}>Edit the profile</Link>
            </Button>
          </PageHead>
          <div className="space-y-6">
            <ProfileNotice status={d.status} reason={d.statusReason} />
            {d.status === "VERIFIED" && (
              <section>
                <h2 className="mb-4 text-lg font-semibold">Times for video consultations</h2>
                <Availability path={`/hospital/doctors/${id}/slots`} minutes={d.consultationMinutes} />
              </section>
            )}
            <DoctorProfile doctor={d} account="None yet, please ask the agency" />
          </div>
        </>
      )}
    </Loaded>
  );
}
