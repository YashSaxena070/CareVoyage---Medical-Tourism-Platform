"use client";

import { ActionButton, ConfirmButton, ReasonDialog } from "@/components/form/action-form";
import { Button } from "@/components/ui/button";
import { DataTable, RowActions, Stacked, type Column } from "@/components/workspace/data-table";
import { Status } from "@/components/workspace/status";
import { ProfileNotice, ProfileState } from "@/features/profiles/shared";
import { useWhen } from "@/hooks/use-when";
import { api } from "@/lib/api";
import type { AccreditationView, PackageView, ProfileStatus } from "@/types/api";

interface ProfileProps {
  /** The address of the profile in the API. */
  path: string;
  name: string;
  kind: "hospital" | "doctor";
  status: ProfileStatus;
  reason: string | null;
}

const CHECKS = {
  hospital: "Compare the name, the address and the licence with an official register before you approve the hospital.",
  doctor: "Compare the name and the registration number with the register of the medical council before you approve the doctor.",
};

/** Whether a profile may be public. Only administrators decide that, and every refusal has a reason. */
export function ProfileDecision({ path, name, kind, status, reason }: ProfileProps) {
  const approve = (
    <ConfirmButton
      trigger={<Button>Approve</Button>}
      title={`Approve ${name}?`}
      text={kind === "hospital" ? "The website shows the hospital from now on, with its approved doctors and packages." : "The website shows the doctor from now on, if the hospital is approved too."}
      confirm="Approve"
      onConfirm={() => api.post(`${path}/approve`)}
      done="The profile is public now"
    />
  );
  if (status === "PENDING_REVIEW") {
    return (
      <section className="rounded-xl bg-brand-50 p-5 ring-1 ring-brand-700/15 ring-inset sm:p-6">
        <ProfileState status={status} />
        <p className="mt-2 leading-7">{CHECKS[kind]}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {approve}
          <ReasonDialog
            trigger={<Button variant="outline">Send back</Button>}
            title={`Send ${name} back?`}
            text="The hospital reads your reason, corrects the profile and sends it again."
            label="What has to change?"
            submit="Send back"
            danger
            onSubmit={(text) => api.post(`${path}/reject`, { reason: text })}
            done="The hospital was informed"
          />
        </div>
      </section>
    );
  }
  return (
    <ProfileNotice status={status} reason={reason}>
      <div className="mt-3 flex flex-wrap gap-2">
        {(status === "DRAFT" || status === "REJECTED") && (
          <ActionButton variant="outline" run={() => api.post(`${path}/submit`)} done="The profile is waiting for a review">
            Start the review
          </ActionButton>
        )}
        {status === "SUSPENDED" && approve}
        {status === "VERIFIED" && (
          <ReasonDialog
            trigger={<Button variant="outline">Take off the website</Button>}
            title={`Take ${name} off the website?`}
            text={kind === "hospital" ? "Patients no longer find the hospital, and it receives no new cases. Running cases go on." : "Patients no longer find the doctor, and nobody can assign new cases."}
            label="Reason"
            submit="Take off the website"
            danger
            onSubmit={(text) => api.post(`${path}/suspend`, { reason: text })}
            done="The profile is no longer public"
          />
        )}
      </div>
    </ProfileNotice>
  );
}

export function PackageDecision({ p }: { p: PackageView }) {
  if (p.status !== "PENDING_REVIEW") return null;
  return (
    <>
      <ActionButton run={() => api.post(`/admin/packages/${p.id}/approve`)} done="The package is public now">
        Approve
      </ActionButton>
      <ReasonDialog
        trigger={<Button variant="outline">Send back</Button>}
        title={`Send ${p.packageName} back?`}
        text="The hospital reads your reason."
        label="What has to change?"
        submit="Send back"
        danger
        onSubmit={(reason) => api.post(`/admin/packages/${p.id}/reject`, { reason })}
        done="The hospital was informed"
      />
    </>
  );
}

const CERTIFICATE_STATES = { SUBMITTED: "Waiting for a check", VERIFIED: "Confirmed by the issuer", REJECTED: "Not confirmed" };

export function CertificateTable({ rows, showHospital, empty }: { rows: AccreditationView[]; showHospital?: boolean; empty: string }) {
  const when = useWhen();
  const columns: Column<AccreditationView>[] = [
    { head: "Issuer", cell: (a) => <Stacked main={<span className="font-semibold text-ink-950">{a.body}</span>} sub={`Number ${a.certificateNumber}`} /> },
    ...(showHospital ? [{ head: "Hospital", cell: (a: AccreditationView) => a.hospitalName }] : []),
    { head: "Valid", cell: (a) => `${when.date(a.validFrom)} to ${when.date(a.validUntil)}` },
    { head: "Status", cell: (a) => <Stacked main={<Status value={a.status} label={CERTIFICATE_STATES[a.status]} />} sub={a.verifiedAt && when.date(a.verifiedAt)} /> },
    {
      head: "Action",
      end: true,
      cell: (a) => (
        <RowActions>
          {a.status !== "VERIFIED" && (
            <ConfirmButton
              trigger={<Button size="sm">Confirm</Button>}
              title="Did the issuer confirm this certificate?"
              text={`Check number ${a.certificateNumber} in the register of ${a.body} first. The website shows the certificate as verified after that.`}
              confirm="Yes, it is confirmed"
              onConfirm={() => api.post(`/admin/accreditations/${a.id}/verify`)}
              done="The website shows the certificate now"
            />
          )}
          {a.status !== "REJECTED" && (
            <ConfirmButton
              trigger={
                <Button size="sm" variant="outline">
                  {a.status === "VERIFIED" ? "Withdraw" : "Refuse"}
                </Button>
              }
              title={a.status === "VERIFIED" ? "Withdraw the confirmation?" : "Refuse this certificate?"}
              text="The website does not show the certificate."
              confirm={a.status === "VERIFIED" ? "Withdraw" : "Refuse"}
              danger
              onConfirm={() => api.post(`/admin/accreditations/${a.id}/reject`)}
              done="The certificate is not shown"
            />
          )}
        </RowActions>
      ),
    },
  ];
  return <DataTable label="Certificates" rows={rows} columns={columns} empty={empty} />;
}
