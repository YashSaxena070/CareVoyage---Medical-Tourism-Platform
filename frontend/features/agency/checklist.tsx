"use client";

import { Status } from "@/components/workspace/status";
import { useMessages } from "@/i18n/client";
import { useWhen } from "@/hooks/use-when";
import type { ChecklistItem, InquiryChecklist } from "@/types/api";

/** Words for a request to the patient, taken from what the list says is missing. */
export const missingLines = (list: InquiryChecklist | undefined) =>
  (list?.items ?? [])
    .filter((i) => i.state !== "PRESENT")
    .map((i) => (i.state === "OUTDATED" && i.maxAgeDays ? `${i.label}, not older than ${i.maxAgeDays} days` : i.label))
    .join("\n");

/** Which papers a treatment needs and which of them are there. It compares kinds and dates only, not what they say. */
export function Checklist({ items }: { items: ChecklistItem[] }) {
  const kinds = useMessages("workspace").documents;
  const when = useWhen();
  return (
    <ul className="divide-y divide-line">
      {items.map((i) => (
        <li key={i.label} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 first:pt-0 last:pb-0">
          <div>
            <p className="text-sm font-medium text-navy-950">{i.label}</p>
            <p className="text-sm text-slate">
              {[kinds[i.type], i.documentDate && `dated ${when.date(i.documentDate)}`, i.maxAgeDays && `at most ${i.maxAgeDays} days old`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <Status value={i.state} label={i.state === "PRESENT" ? "There" : i.state === "OUTDATED" ? "Too old" : "Missing"} />
        </li>
      ))}
    </ul>
  );
}
