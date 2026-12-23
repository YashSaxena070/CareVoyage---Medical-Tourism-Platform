"use client";

import { SparklesIcon } from "lucide-react";
import { useState } from "react";
import { BulletList, Facts } from "@/components/site/section";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Notice } from "@/components/workspace/page";
import { Loaded } from "@/components/workspace/state";
import { useAction, useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { percent } from "@/lib/format";
import { staffLabel } from "@/lib/labels";
import type { DocumentView, ExtractionView } from "@/types/api";

function Result({ id }: { id: string }) {
  const query = useApi<ExtractionView | null>(`/ai/documents/${id}/extraction`);
  const read = useAction(() => api.post<ExtractionView>(`/ai/documents/${id}/extract`));
  const button = (label: string) => (
    <Button disabled={read.isPending} variant={query.data ? "outline" : "default"} onClick={() => read.mutate()}>
      {read.isPending && <Spinner />}
      {read.isPending ? "Reading the document" : label}
    </Button>
  );
  return (
    <Loaded query={query}>
      {(x) =>
        x === null ? (
          button("Read the document")
        ) : (
          <div className="space-y-5">
            {x.error && (
              <Notice tone="bad" title="The document could not be read">
                {x.error}
              </Notice>
            )}
            {x.result && (
              <>
                <Facts
                  items={[
                    ["Kind of document", staffLabel(x.result.detectedType)],
                    ["Certainty", percent(x.result.confidence * 100)],
                    ...x.result.fields.map((f): [string, string] => [f.label, f.value]),
                  ]}
                />
                {x.result.summary.length > 0 && (
                  <div>
                    <h3 className="mb-2 font-semibold">What the document says</h3>
                    <div dir="auto" className="text-sm">
                      <BulletList items={x.result.summary} />
                    </div>
                  </div>
                )}
                {x.result.warnings.length > 0 && (
                  <Notice tone="warn" title="Please check">
                    <ul className="list-disc ps-5">
                      {x.result.warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </Notice>
                )}
              </>
            )}
            <p className="text-sm leading-6 text-slate">{x.disclaimer}</p>
            {button("Read it again")}
          </div>
        )
      }
    </Loaded>
  );
}

/** Reads the data of a medical document for the paperwork. It never judges what they mean for the patient. */
export function ExtractionDialog({ document: d }: { document: DocumentView }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={`Read with AI: ${d.filename}`}>
          <SparklesIcon aria-hidden="true" />
          Read with AI
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="pe-8">
          <DialogTitle className="text-xl leading-snug break-all">{d.filename}</DialogTitle>
          <DialogDescription className="leading-6">Machine-read data for the paperwork. Compare it with the document. It is not a medical opinion.</DialogDescription>
        </DialogHeader>
        <Result id={d.id} />
      </DialogContent>
    </Dialog>
  );
}
