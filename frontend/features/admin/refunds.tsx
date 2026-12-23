"use client";

import { ReasonDialog } from "@/components/form/action-form";
import { Button } from "@/components/ui/button";
import { ApiTable, RowActions, type Column } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { useAccount } from "@/components/workspace/session";
import { REFUND_OPTIONS, useRefundColumns } from "@/features/agency/invoices";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";
import type { RefundView } from "@/types/api";

function Decision({ refund: r }: { refund: RefundView }) {
  const account = useAccount();
  if (r.status !== "REQUESTED") return "–";
  if (r.requestedById === account.id) return <span className="text-slate">Another administrator decides</span>;
  const send = (answer: "approve" | "reject") => (note: string) => api.post<RefundView>(`/admin/refunds/${r.id}/${answer}`, { note });
  return (
    <RowActions>
      <ReasonDialog
        trigger={<Button size="sm">Approve</Button>}
        title={`Pay back ${inr(r.amountInr)} to ${r.patientName}?`}
        text={`The money goes back the way it came. ${r.requestedByName} asked for it: ${r.reason}`}
        label="Why do you approve it?"
        submit="Approve the refund"
        max={600}
        onSubmit={send("approve")}
        done="The refund was approved"
      />
      <ReasonDialog
        trigger={
          <Button size="sm" variant="outline">
            Reject
          </Button>
        }
        title={`Reject the refund of ${inr(r.amountInr)}?`}
        text={`${r.requestedByName} asked for it: ${r.reason}`}
        label="Why do you reject it?"
        submit="Reject the refund"
        danger
        max={600}
        onSubmit={send("reject")}
        done="The refund was rejected"
      />
    </RowActions>
  );
}

export function Refunds() {
  const columns: Column<RefundView>[] = [...useRefundColumns(), { head: "Decision", end: true, cell: (r) => <Decision refund={r} /> }];
  return (
    <>
      <PageHead title="Refunds" text="Two people take part in every refund: the one who asks for it, and an administrator who decides." />
      <ApiTable<RefundView> path="/agency/refunds" label="Refunds" filters={[{ name: "status", label: "Status", all: "Every status", options: REFUND_OPTIONS }]} empty="No refund matches" columns={columns} />
    </>
  );
}
