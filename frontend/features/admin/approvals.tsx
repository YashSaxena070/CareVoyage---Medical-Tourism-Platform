"use client";

import { DataTable, Stacked } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { Empty, Loaded } from "@/components/workspace/state";
import { TabLinks, useTab } from "@/components/workspace/tab-links";
import { PackageCard } from "@/features/profiles/packages";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import type { AccreditationView, DoctorProfileView, HospitalProfileView, PackageView, PageResponse } from "@/types/api";
import { CertificateTable, PackageDecision } from "./decisions";

const WAITING = { params: { status: "PENDING_REVIEW", size: 100 } };

/** Everything that waits for a decision before the website may show it. */
export function Approvals() {
  const when = useWhen();
  const hospitals = useApi<PageResponse<HospitalProfileView>>("/admin/hospitals", WAITING);
  const doctors = useApi<PageResponse<DoctorProfileView>>("/admin/doctors", WAITING);
  const packages = useApi<PageResponse<PackageView>>("/admin/packages", WAITING);
  const certificates = useApi<AccreditationView[]>("/admin/accreditations", { params: { status: "SUBMITTED" } });
  const tabs = [
    { key: "", label: "Hospitals", count: hospitals.data?.totalItems },
    { key: "doctors", label: "Doctors", count: doctors.data?.totalItems },
    { key: "packages", label: "Packages", count: packages.data?.totalItems },
    { key: "certificates", label: "Certificates", count: certificates.data?.length },
  ];
  const tab = useTab(tabs);
  return (
    <>
      <PageHead title="Approvals" text="The website shows a hospital, a doctor, a price or a certificate only after an administrator has checked it." />
      <TabLinks label="What is waiting" tabs={tabs} current={tab} />
      {tab === "" && (
        <Loaded query={hospitals}>
          {(page) => (
            <DataTable
              label="Hospitals that wait for a review"
              rows={page.items}
              href={(h) => `/admin/hospitals/${h.id}`}
              empty="No hospital is waiting"
              columns={[
                { head: "Hospital", cell: (h) => h.name },
                { head: "City", cell: (h) => `${h.city}, ${h.state}` },
                { head: "Contact", cell: (h) => <Stacked main={h.contactEmail} sub={h.contactPhone} /> },
                { head: "Sent", cell: (h) => when.dateTime(h.updatedAt) },
              ]}
            />
          )}
        </Loaded>
      )}
      {tab === "doctors" && (
        <Loaded query={doctors}>
          {(page) => (
            <DataTable
              label="Doctors who wait for a review"
              rows={page.items}
              href={(d) => `/admin/doctors/${d.id}`}
              empty="No doctor is waiting"
              columns={[
                { head: "Doctor", cell: (d) => d.fullName },
                { head: "Hospital", cell: (d) => d.hospitalName },
                { head: "Registration", cell: (d) => <Stacked main={d.registrationNumber} sub={d.registrationCouncil} /> },
                { head: "Sent", cell: (d) => when.dateTime(d.updatedAt) },
              ]}
            />
          )}
        </Loaded>
      )}
      {tab === "packages" && (
        <Loaded query={packages}>
          {(page) =>
            page.items.length === 0 ? (
              <Empty title="No package is waiting" />
            ) : (
              <div className="space-y-5">
                {page.items.map((p) => (
                  <PackageCard key={p.id} p={p} showHospital>
                    <PackageDecision p={p} />
                  </PackageCard>
                ))}
              </div>
            )
          }
        </Loaded>
      )}
      {tab === "certificates" && <Loaded query={certificates}>{(rows) => <CertificateTable rows={rows} showHospital empty="No certificate is waiting" />}</Loaded>}
    </>
  );
}
