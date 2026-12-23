"use client";

import { ActionButton } from "@/components/form/action-form";
import { DocumentList, UploadForm } from "@/components/workspace/documents";
import { Notice, PageHead, Panel } from "@/components/workspace/page";
import { Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import type { PatientVerification } from "@/types/api";
import { MissingDocuments, PatientStatus } from "./shared";

export function Verification() {
  const t = useMessages("patient").verification;
  const when = useWhen();
  const query = useApi<PatientVerification>("/patient/verification");
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <Loaded query={query}>
        {(v) => {
          const open = v.status === "NOT_SUBMITTED" || v.status === "RESUBMISSION_REQUIRED";
          return (
            <div className="space-y-6">
              <Panel>
                <PatientStatus kind="verification" value={v.status} className="text-base font-semibold" />
                <p className="mt-2 max-w-2xl leading-7 text-slate">{t.explain[v.status]}</p>
                {v.status === "REJECTED" && v.rejectionReason && (
                  <Notice tone="bad" title={t.reason} className="mt-5">
                    <p dir="auto">{v.rejectionReason}</p>
                  </Notice>
                )}
                {v.status === "RESUBMISSION_REQUIRED" && (
                  <Notice tone="warn" title={t.instructions} className="mt-5">
                    {v.resubmissionInstructions && (
                      <p dir="auto" className="whitespace-pre-line">
                        {v.resubmissionInstructions}
                      </p>
                    )}
                    <MissingDocuments items={v.missingDocuments} />
                  </Notice>
                )}
              </Panel>
              {v.identityDocuments.length > 0 && (
                <Panel title={t.documents} text={t.documentsText}>
                  <DocumentList documents={v.identityDocuments} remove={open ? (id) => api.delete(`/patient/documents/${id}`) : undefined} />
                  {v.canSubmit && (
                    <ActionButton className="mt-4" size="lg" run={() => api.post("/patient/verification/submit")} done={t.submitted}>
                      {t.submit}
                    </ActionButton>
                  )}
                </Panel>
              )}
              {open && (
                <Panel title={t.add} text={v.identityDocuments.length === 0 ? t.documentsText : undefined}>
                  <UploadForm path="/patient/documents" types={["PASSPORT", "NATIONAL_ID"]} />
                </Panel>
              )}
              {v.history.length > 0 && (
                <Panel title={t.history}>
                  <ol className="space-y-3">
                    {v.history.map((e) => (
                      <li key={e.at} className="flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm">
                        <PatientStatus kind="verification" value={e.to} />
                        <span className="text-slate">{when.dateTime(e.at)}</span>
                      </li>
                    ))}
                  </ol>
                </Panel>
              )}
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
