"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Notice, PageHead, Panel } from "@/components/workspace/page";
import { PdfButton, QuotationSheet } from "@/components/workspace/sheets";
import { Loaded, PageSkeleton } from "@/components/workspace/state";
import { QuotationState } from "@/features/care/quotations";
import { useApi } from "@/hooks/use-api";
import type { QuotationView } from "@/types/api";

export function AgencyQuotation({ id }: { id: string }) {
  const query = useApi<QuotationView>(`/quotations/${id}`);
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(q) => (
        <>
          <PageHead back={{ href: `/coordinator/inquiries/${q.inquiryId}`, label: q.inquiryReference }} title={q.reference} text={`${q.patientName} · ${q.hospitalName}, ${q.hospitalCity}`}>
            <PdfButton path={`/quotations/${id}/pdf`} />
            <Button asChild variant="outline">
              <Link href={`/coordinator/patients/${q.patientId}`}>Open the patient</Link>
            </Button>
          </PageHead>
          <div className="mb-6">
            <QuotationState q={q} />
          </div>
          {q.responseNote && (
            <Notice className="mb-6" title={q.status === "WITHDRAWN" ? "Reason of the hospital" : "Answer of the patient"}>
              {q.responseNote}
            </Notice>
          )}
          <Panel title={q.title} text="Written by the hospital. The agency cannot change it.">
            <QuotationSheet quotation={q} />
          </Panel>
        </>
      )}
    </Loaded>
  );
}
