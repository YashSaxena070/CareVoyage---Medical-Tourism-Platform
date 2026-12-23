"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/form/action-form";
import { BulletList, Facts } from "@/components/site/section";
import { DemoTag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { ApiList, ApiTable, Stacked } from "@/components/workspace/data-table";
import { PageHead, Panel } from "@/components/workspace/page";
import { Empty, Loaded, PageSkeleton } from "@/components/workspace/state";
import { TabLinks, useTab } from "@/components/workspace/tab-links";
import { HospitalForm } from "@/features/profiles/hospital-form";
import { PackageCard, PackageDialog } from "@/features/profiles/packages";
import { PrivatePhoto, PROFILE_STATES, ProfileState, useSpecialtyNames } from "@/features/profiles/shared";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { kilometres, languageName, number } from "@/lib/format";
import type { AccreditationView, HospitalProfileView, PackageView } from "@/types/api";
import { CertificateTable, PackageDecision, ProfileDecision } from "./decisions";
import { DoctorTable } from "./doctors";

export function AdminHospitals() {
  return (
    <>
      <PageHead title="Hospitals" text="Every hospital, also those that the website does not show.">
        <Button asChild>
          <Link href="/admin/hospitals/new">Add a hospital</Link>
        </Button>
      </PageHead>
      <ApiTable<HospitalProfileView>
        path="/admin/hospitals"
        label="Hospitals"
        search="Name or city"
        filters={[{ name: "status", label: "Status", all: "Every status", options: PROFILE_STATES }]}
        href={(h) => `/admin/hospitals/${h.id}`}
        empty="No hospital matches"
        columns={[
          { head: "Hospital", cell: (h) => h.name },
          { head: "City", cell: (h) => `${h.city}, ${h.state}` },
          { head: "Status", cell: (h) => <Stacked main={<ProfileState status={h.status} />} sub={h.featured && "On the first page"} /> },
          { head: "Doctors", end: true, cell: (h) => number(h.doctorCount) },
          { head: "Packages", end: true, cell: (h) => number(h.packageCount) },
          { head: "Accounts", end: true, cell: (h) => number(h.staffCount) },
        ]}
      />
    </>
  );
}

export function NewHospital() {
  const router = useRouter();
  return (
    <>
      <PageHead back={{ href: "/admin/hospitals", label: "All hospitals" }} title="Add a hospital" text="It starts as a draft. Add doctors and packages, then review and approve it." />
      <HospitalForm admin save={(v) => api.post<HospitalProfileView>("/admin/hospitals", v)} onDone={(h) => router.push(`/admin/hospitals/${h.id}`)} />
    </>
  );
}

export function EditHospital({ id }: { id: string }) {
  const router = useRouter();
  const back = `/admin/hospitals/${id}`;
  const query = useApi<HospitalProfileView>(`/admin/hospitals/${id}`);
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(h) => (
        <>
          <PageHead back={{ href: back, label: h.name }} title="Edit the profile" />
          <HospitalForm
            admin
            hospital={h}
            save={(v) => api.put<HospitalProfileView>(`/admin/hospitals/${id}`, v)}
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

function Profile({ h }: { h: HospitalProfileView }) {
  const specialties = useSpecialtyNames(h.specialtySlugs);
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
      <div className="space-y-6">
        <Panel title="Profile">
          <p className="font-medium text-navy-900">{h.summary}</p>
          <p className="mt-4 leading-7 whitespace-pre-line">{h.description}</p>
          {h.facilities.length > 0 && (
            <>
              <h3 className="mt-6 mb-3 font-semibold">Facilities</h3>
              <BulletList items={h.facilities} />
            </>
          )}
        </Panel>
        {h.images.length > 0 && (
          <Panel title="Photos">
            <ul className="grid gap-4 sm:grid-cols-2">
              {h.images.map((image) => (
                <li key={image.id} className="overflow-hidden rounded-lg border border-line">
                  <div className="aspect-3/2 bg-mist">
                    <PrivatePhoto path={`/admin/hospital-images/${image.id}`} alt={image.caption ?? ""} />
                  </div>
                  <p className="p-3 text-sm leading-5">{image.caption}</p>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
      <Panel title="Details">
        <Facts
          items={[
            ["Specialties", specialties],
            ["Address", h.address.includes(h.city) ? h.address : `${h.address}, ${h.city}, ${h.state}`],
            ["Email", h.contactEmail],
            ["Phone", h.contactPhone],
            ["Website", h.website ?? "–"],
            ["Beds", h.bedCount ? number(h.bedCount) : "–"],
            ["Founded", h.establishedYear ? String(h.establishedYear) : "–"],
            ["Airport", h.nearestAirport ? [h.nearestAirport, h.airportDistanceKm && kilometres(h.airportDistanceKm)].filter(Boolean).join(", ") : "–"],
            ["Languages", h.languages.map((l) => languageName(l)).join(", ")],
            ["Accounts", number(h.staffCount)],
          ]}
        />
        <Button asChild variant="outline" className="mt-5">
          <Link href={`/admin/users/new?role=HOSPITAL_ADMIN&hospital=${h.id}`}>Give somebody access</Link>
        </Button>
      </Panel>
    </div>
  );
}

function Packages({ id }: { id: string }) {
  const path = `/admin/hospitals/${id}/packages`;
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-sm text-slate">A price that you enter is marked as an estimate of the agency. Only the hospital itself can confirm a price.</p>
        <PackageDialog path={path} trigger={<Button>Add a package</Button>} />
      </div>
      <ApiList<PackageView> path="/admin/packages" fixed={{ hospitalId: id }} size={50}>
        {(all) => {
          const packages = all.filter((p) => p.status !== "ARCHIVED");
          if (packages.length === 0) return <Empty title="No packages yet" />;
          return (
            <div className="space-y-5">
              {packages.map((p) => (
                <PackageCard key={p.id} p={p}>
                  <PackageDecision p={p} />
                  <PackageDialog path={path} value={p} trigger={<Button variant="outline">Change</Button>} />
                  <ConfirmButton
                    trigger={<Button variant="ghost">Remove</Button>}
                    title={`Remove ${p.packageName}?`}
                    text="Patients no longer see it. Quotations that were already sent stay valid."
                    confirm="Remove"
                    danger
                    onConfirm={() => api.delete(`${path}/${p.id}`)}
                    done="The package was removed"
                  />
                </PackageCard>
              ))}
            </div>
          );
        }}
      </ApiList>
    </>
  );
}

function Certificates({ id }: { id: string }) {
  const query = useApi<AccreditationView[]>("/admin/accreditations", { params: { hospitalId: id } });
  return <Loaded query={query}>{(rows) => <CertificateTable rows={rows} empty="The hospital has not entered a certificate" />}</Loaded>;
}

export function AdminHospital({ id }: { id: string }) {
  const query = useApi<HospitalProfileView>(`/admin/hospitals/${id}`);
  const tabs = [
    { key: "", label: "Profile" },
    { key: "doctors", label: "Doctors" },
    { key: "packages", label: "Packages" },
    { key: "certificates", label: "Certificates" },
  ];
  const tab = useTab(tabs);
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(h) => (
        <>
          <PageHead
            back={{ href: "/admin/hospitals", label: "All hospitals" }}
            title={h.name}
            text={
              <span className="flex flex-wrap items-center gap-3">
                {h.city}, {h.state}
                {h.demo && <DemoTag>Fictional</DemoTag>}
              </span>
            }
          >
            {h.status === "VERIFIED" && (
              <Button asChild variant="ghost">
                <a href={`/hospitals/${h.slug}`} target="_blank" rel="noreferrer">
                  See it on the website
                </a>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href={`/admin/hospitals/${id}/edit`}>Edit the profile</Link>
            </Button>
          </PageHead>
          <div className="mb-6">
            <ProfileDecision path={`/admin/hospitals/${id}`} name={h.name} kind="hospital" status={h.status} reason={h.statusReason} />
          </div>
          <TabLinks label="Parts of the record" tabs={tabs} current={tab} />
          {tab === "" && <Profile h={h} />}
          {tab === "doctors" && <DoctorTable hospitalId={id} />}
          {tab === "packages" && <Packages id={id} />}
          {tab === "certificates" && <Certificates id={id} />}
        </>
      )}
    </Loaded>
  );
}
