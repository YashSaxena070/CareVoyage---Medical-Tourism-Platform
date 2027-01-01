"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionButton, ConfirmButton, FormDialog, ReasonDialog } from "@/components/form/action-form";
import { TextareaField } from "@/components/form/fields";
import { Facts } from "@/components/site/section";
import { Button } from "@/components/ui/button";
import { ApiTable, Stacked } from "@/components/workspace/data-table";
import { DocumentList } from "@/components/workspace/documents";
import { Notice, PageHead, Panel } from "@/components/workspace/page";
import { Loaded, PageSkeleton } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import type { VerificationDetail, VerificationRow, VerificationStatus } from "@/types/api";
import { resubmissionSchema } from "@/validations/agency";
import { IDENTITY_OPTIONS, IdentityState } from "./shared";

export function VerificationList() {
  const when = useWhen();
  return (
    <>
      <PageHead title="Identity checks" text="Confirms who the patient is. It says nothing about the health of a person or whether a treatment is possible." />
      <ApiTable<VerificationRow>
        path="/agency/verifications"
        label="Identity checks"
        search="Name or patient number"
        filters={[{ name: "status", label: "Status", all: "Every status", options: IDENTITY_OPTIONS.filter((o) => o.value !== "NOT_SUBMITTED") }]}
        href={(v) => `/coordinator/verifications/${v.id}`}
        empty="No identity check matches"
        columns={[
          { head: "Patient", cell: (v) => <Stacked main={v.patientName} sub={v.patientNumber} /> },
          { head: "Country", cell: (v) => v.countryName },
          { head: "Sent", cell: (v) => (v.submittedAt ? when.dateTime(v.submittedAt) : "–"), className: "whitespace-nowrap" },
          { head: "Attempt", cell: (v) => v.attempt },
          { head: "Checked by", cell: (v) => v.reviewerName ?? "–" },
          { head: "Status", cell: (v) => <IdentityState status={v.status} /> },
        ]}
      />
    </>
  );
}

const NEXT: Record<VerificationStatus, string> = {
  NOT_SUBMITTED: "The patient has not sent any documents yet.",
  PENDING: "Start the check, so that nobody else does it at the same time.",
  UNDER_REVIEW: "Open the documents and compare name, date of birth and validity with the data of the account.",
  VERIFIED: "The identity is confirmed. A coordinator is assigned to the patient.",
  REJECTED: "The patient was told why the identity could not be confirmed.",
  RESUBMISSION_REQUIRED: "Waiting for new documents from the patient.",
};

function Actions({ id, status, onDecided }: { id: string; status: VerificationStatus; onDecided: (v: VerificationDetail) => void }) {
  const { errors, optional } = useMessages("common");
  const path = `/agency/verifications/${id}`;
  const decide = async (decision: string, body?: unknown) => onDecided(await api.post<VerificationDetail>(`${path}/${decision}`, body));
  if (status === "PENDING") {
    return (
      <ActionButton run={() => api.post(`${path}/start`)} done="You are checking this identity now">
        Start the check
      </ActionButton>
    );
  }
  if (status !== "UNDER_REVIEW") return null;
  return (
    <>
      <ConfirmButton
        trigger={<Button>Confirm the identity</Button>}
        title="Do the documents belong to this person?"
        text="You confirm the identity only. Whether a treatment is suitable is decided by a doctor."
        confirm="Confirm"
        onConfirm={() => decide("approve")}
        done="The identity is confirmed"
      />
      <FormDialog
        trigger={<Button variant="outline">Ask for new documents</Button>}
        title="Ask for new documents"
        text="The patient reads your instructions and can send the documents again."
        schema={resubmissionSchema(errors)}
        values={{ instructions: "", missingDocuments: "" }}
        onSubmit={(v) => decide("request-resubmission", v)}
        submit="Send"
        done="The patient was informed"
      >
        {({ control }) => (
          <>
            <TextareaField control={control} name="instructions" label="What is wrong, and what should the patient do?" rows={4} maxLength={1000} />
            <TextareaField control={control} name="missingDocuments" label="Missing documents" optional={optional} hint="One per line" rows={3} />
          </>
        )}
      </FormDialog>
      <ReasonDialog
        trigger={<Button variant="ghost">Reject</Button>}
        title="Reject this identity check?"
        text="Use this only if the documents do not belong to this person or are forged. The patient reads your reason."
        label="Reason"
        submit="Reject"
        danger
        max={1000}
        onSubmit={(reason) => decide("reject", { reason })}
        done="The identity check was rejected"
      />
    </>
  );
}

export function VerificationView({ id }: { id: string }) {
  const query = useApi<VerificationDetail>(`/agency/verifications/${id}`);
  const [decided, setDecided] = useState<VerificationDetail>();
  // After the decision a colleague may look after the patient, and the access of the reviewer ends. The result is still shown.
  if (decided && query.isError) return <Result detail={decided} />;
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(v) => <Check detail={v} onDecided={setDecided} />}
    </Loaded>
  );
}

const headOf = (s: VerificationRow) => ({ back: { href: "/coordinator/verifications", label: "All identity checks" }, title: s.patientName, text: `Identity check · ${s.patientNumber}` });

function Result({ detail: { summary: s } }: { detail: VerificationDetail }) {
  return (
    <>
      <PageHead {...headOf(s)} />
      <section className="rounded-xl bg-brand-50 p-5 ring-1 ring-brand-700/15 ring-inset sm:p-6">
        <IdentityState status={s.status} />
        <p className="mt-2 max-w-2xl leading-7">{NEXT[s.status]} The data and the documents are closed for you now.</p>
        <Button asChild className="mt-4">
          <Link href="/coordinator/verifications?status=PENDING">Next identity check</Link>
        </Button>
      </section>
    </>
  );
}

function Check({ detail: v, onDecided }: { detail: VerificationDetail; onDecided: (v: VerificationDetail) => void }) {
  const when = useWhen();
  const s = v.summary;
  return (
    <>
      <PageHead {...headOf(s)}>
        <Button asChild variant="outline">
          <Link href={`/coordinator/patients/${s.patientId}`}>Open the patient</Link>
        </Button>
      </PageHead>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <section className="rounded-xl bg-brand-50 p-5 ring-1 ring-brand-700/15 ring-inset sm:p-6">
            <IdentityState status={s.status} />
            <p className="mt-2 max-w-2xl leading-7">{NEXT[s.status]}</p>
            <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
              <Actions id={s.id} status={s.status} onDecided={onDecided} />
            </div>
          </section>
          {(v.rejectionReason || v.resubmissionInstructions) && (
            <Notice tone="warn" title={v.rejectionReason ? "Reason given to the patient" : "Instructions given to the patient"}>
              <p>{v.rejectionReason ?? v.resubmissionInstructions}</p>
              {v.missingDocuments.length > 0 && <p className="mt-1">Missing: {v.missingDocuments.join(", ")}</p>}
            </Notice>
          )}
          <Panel title="Identity documents" text="Every time a file is opened, this is recorded. The AI never reads identity documents.">
            <DocumentList documents={v.documents} empty="No documents were sent" />
          </Panel>
          <Panel title="History">
            <ol className="divide-y divide-line">
              {v.history.map((h, i) => (
                <li key={i} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 py-3 first:pt-0 last:pb-0">
                  <div>
                    <IdentityState status={h.to} />
                    {h.note && <p className="mt-1 text-sm leading-6 text-slate">{h.note}</p>}
                  </div>
                  <p className="text-sm text-slate">
                    {when.dateTime(h.at)}
                    {h.actor && `, ${h.actor}`}
                  </p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <Panel title="Data of the account" text="These must match the documents.">
          <Facts
            items={[
              ["Name", s.patientName],
              ["Date of birth", date(v.dateOfBirth)],
              ["Country", s.countryName],
              ["Email", v.email],
              ["Phone", v.phone],
              ["Attempt", s.attempt],
              ["Checked by", s.reviewerName ?? "Nobody yet"],
            ]}
          />
        </Panel>
      </div>
    </>
  );
}
