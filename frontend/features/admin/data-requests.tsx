"use client";

import Link from "next/link";
import { ReasonDialog } from "@/components/form/action-form";
import { Button } from "@/components/ui/button";
import { DataTable, RowActions, Stacked } from "@/components/workspace/data-table";
import { Notice, PageHead } from "@/components/workspace/page";
import { Loaded } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { api } from "@/lib/api";
import type { DataRequestView } from "@/types/api";

const STATES: Record<string, { label: string; tone: "waiting" | "good" | "quiet" }> = {
  OPEN: { label: "Waiting for a decision", tone: "waiting" },
  COMPLETED: { label: "Data deleted", tone: "good" },
  DECLINED: { label: "Declined", tone: "quiet" },
};

function Decision({ request: r }: { request: DataRequestView }) {
  const decide = (completed: boolean) => (note: string) => api.post<DataRequestView>(`/admin/data-requests/${r.id}/decide`, { completed, note });
  return (
    <RowActions>
      {!r.obstacle && (
        <ReasonDialog
          trigger={
            <Button size="sm" variant="destructive">
              Delete the data
            </Button>
          }
          title={`Delete the data of ${r.patientName}?`}
          text="All files, the medical history, messages, contact details and internal notes are erased, running cases and bookings end, and the account is closed. Nobody can undo this."
          label="Note for the audit trail"
          submit="Delete for good"
          danger
          max={1000}
          onSubmit={decide(true)}
          done="The data was deleted and the account is closed"
        />
      )}
      <ReasonDialog
        trigger={
          <Button size="sm" variant="outline">
            Decline
          </Button>
        }
        title={`Decline the request of ${r.patientName}?`}
        text="For example while a treatment is running or an invoice is open. The patient reads your reason."
        label="Reason for the patient"
        submit="Decline"
        max={1000}
        onSubmit={decide(false)}
        done="The patient was informed"
      />
    </RowActions>
  );
}

export function DataRequests() {
  const when = useWhen();
  const query = useApi<DataRequestView[]>("/admin/data-requests");
  return (
    <>
      <PageHead title="Data requests" text="Patients who ask for the deletion of their account. Patients download their own data themselves, without a request." />
      <Notice tone="warn" title="Before you delete" className="mb-6">
        Ask the hospital whether a doctor still waits for a follow-up. Invoices, payments, quotations, assessments of doctors and the audit trail stay for the time that the law sets, with the name and the year of birth.
      </Notice>
      <Loaded query={query}>
        {(requests) => (
          <DataTable
            label="Data requests"
            rows={requests}
            empty="Nobody has asked for a deletion"
            columns={[
              {
                head: "Patient",
                cell: (r) => (
                  <Stacked
                    main={
                      <Link href={`/coordinator/patients/${r.patientId}`} className="font-semibold text-navy-950 hover:text-teal-700 hover:underline">
                        {r.patientName}
                      </Link>
                    }
                    sub={r.patientNumber}
                  />
                ),
              },
              { head: "Asked on", cell: (r) => when.dateTime(r.createdAt), className: "whitespace-nowrap" },
              { head: "Status", cell: (r) => <Stacked main={<Status value={r.status} label={STATES[r.status]?.label} tone={STATES[r.status]?.tone} />} sub={r.obstacle ? `Not possible yet: ${r.obstacle}` : r.handledAt && when.dateTime(r.handledAt)} /> },
              { head: "Note", cell: (r) => r.note || "–", className: "max-w-xs" },
              { head: "Decision", end: true, cell: (r) => (r.status === "OPEN" ? <Decision request={r} /> : "–") },
            ]}
          />
        )}
      </Loaded>
    </>
  );
}
