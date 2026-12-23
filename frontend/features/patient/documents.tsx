"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DocumentList, UploadForm } from "@/components/workspace/documents";
import { PageHead, Panel } from "@/components/workspace/page";
import { Empty, Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import type { DocumentCategory, DocumentType, DocumentView } from "@/types/api";

export const MEDICAL_TYPES: DocumentType[] = ["MEDICAL_REPORT", "LAB_REPORT", "IMAGING_REPORT", "PRESCRIPTION", "TREATMENT_RECORD", "OTHER"];
const GROUPS: DocumentCategory[] = ["MEDICAL", "DISCHARGE", "TRAVEL", "IDENTITY"];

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
                      <DocumentList documents={documents} remove={identity ? undefined : remove} />
                    </Panel>
                  );
                })}
              </div>
            )
          }
        </Loaded>
        <Panel title={t.add} text={t.addText} className="h-fit max-lg:order-first">
          <UploadForm path="/patient/documents" types={[...MEDICAL_TYPES, "VISA_DOCUMENT"]} withDate />
        </Panel>
      </div>
    </>
  );
}
