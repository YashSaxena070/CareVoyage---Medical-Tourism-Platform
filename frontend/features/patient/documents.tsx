"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DocumentList, UploadForm } from "@/components/workspace/documents";
import { PageHead, Panel } from "@/components/workspace/page";
import { Empty, Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { api } from "@/lib/api";
import type { DocumentCategory, DocumentType, DocumentView } from "@/types/api";

export const MEDICAL_TYPES: DocumentType[] = ["MEDICAL_REPORT", "MEDICAL_HISTORY", "LAB_REPORT", "IMAGING_REPORT", "XRAY", "PRESCRIPTION", "TREATMENT_RECORD", "FOLLOW_UP_DOCUMENT", "OTHER"];
const OTHER_TYPES: DocumentType[] = ["VISA_DOCUMENT", "TRAVEL_DOCUMENT", "HOSPITAL_QUOTATION", "PAYMENT_RECEIPT"];
const GROUPS: DocumentCategory[] = ["MEDICAL", "DISCHARGE", "TRAVEL", "FINANCIAL", "IDENTITY"];

/** A document that was not accepted can be sent again. The new file takes its place in every inquiry. */
export function ReplaceDocument({ document: d }: { document: DocumentView }) {
  const t = useMessages("patient").documents;
  const [open, setOpen] = useState(false);
  if (d.reviewStatus !== "REJECTED" || d.replaced || d.category === "IDENTITY") return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" aria-label={`${t.replace}: ${d.filename}`}>
          {t.replace}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader className="pe-8">
          <DialogTitle className="text-xl leading-snug">{t.replace}</DialogTitle>
          <DialogDescription className="leading-6 break-words">{fill(t.replaceText, { name: d.filename })}</DialogDescription>
        </DialogHeader>
        <UploadForm path={`/patient/documents/${d.id}/replacement`} types={[d.type]} withDate onUploaded={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function Documents() {
  const texts = useMessages("patient");
  const t = texts.documents;
  const query = useApi<DocumentView[]>("/patient/documents");
  const remove = (id: string) => api.delete(`/patient/documents/${id}`);
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Loaded query={query}>
          {(all) =>
            all.length === 0 ? (
              <Empty title={t.none} text={t.noneText} />
            ) : (
              <div className="space-y-6">
                {GROUPS.map((group) => {
                  const documents = all.filter((d) => d.category === group);
                  if (documents.length === 0) return null;
                  const identity = group === "IDENTITY";
                  return (
                    <Panel
                      key={group}
                      title={t.groups[group]}
                      action={
                        identity && (
                          <Button asChild variant="link" size="sm" className="px-0">
                            <Link href="/patient/verification">{texts.nav.verification}</Link>
                          </Button>
                        )
                      }
                    >
                      <DocumentList documents={documents} reviews remove={identity ? undefined : remove} extra={(d) => <ReplaceDocument document={d} />} />
                    </Panel>
                  );
                })}
              </div>
            )
          }
        </Loaded>
        <Panel title={t.add} text={t.addText} className="h-fit max-lg:order-first">
          <UploadForm path="/patient/documents" types={[...MEDICAL_TYPES, ...OTHER_TYPES]} withDate />
        </Panel>
      </div>
    </>
  );
}
