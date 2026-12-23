"use client";

import { Status, type Tone } from "@/components/workspace/status";
import { useMessages } from "@/i18n/client";
import type { Dictionary } from "@/i18n/en";
import { treatmentName } from "@/i18n/names";

type Kind = keyof Dictionary["patient"]["status"];

/** For the patient some states mean "it is your turn", which staff see in another way. */
const TURN: Partial<Record<Kind, Record<string, Tone>>> = { quotation: { SENT: "waiting" }, invoice: { ISSUED: "waiting" }, case: { CONSENTED: "active", ACCEPTED: "active", CONSULTED: "active" } };

export function PatientStatus({ kind, value, className }: { kind: Kind; value: string; className?: string }) {
  const labels = useMessages("patient").status[kind] as Record<string, string>;
  return <Status value={value} label={labels[value]} tone={TURN[kind]?.[value]} className={className} />;
}

export function useTreatmentName() {
  const catalogue = useMessages("catalogue");
  return (slug: string, english: string) => treatmentName(catalogue, slug, english);
}

/** The agency names standard papers by their code and everything else in its own words. */
export function MissingDocuments({ items }: { items: string[] }) {
  const labels = useMessages("workspace").documents as Record<string, string>;
  if (items.length === 0) return null;
  return (
    <ul className="mt-2 list-disc space-y-1 ps-5">
      {items.map((item) => (
        <li key={item} dir="auto">
          {labels[item] ?? item}
        </li>
      ))}
    </ul>
  );
}
