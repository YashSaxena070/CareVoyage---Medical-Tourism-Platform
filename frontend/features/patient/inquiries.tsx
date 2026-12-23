"use client";

import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageHead } from "@/components/workspace/page";
import { Empty, Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import type { InquirySummary } from "@/types/api";
import { PatientStatus, useTreatmentName } from "./shared";

export function Inquiries() {
  const t = useMessages("patient").inquiries;
  const when = useWhen();
  const treatment = useTreatmentName();
  const query = useApi<InquirySummary[]>("/patient/inquiries");
  const create = (
    <Button asChild>
      <Link href="/patient/inquiries/new">
        <PlusIcon aria-hidden="true" />
        {t.create}
      </Link>
    </Button>
  );
  return (
    <>
      <PageHead title={t.title} text={t.text}>
        {!!query.data?.length && create}
      </PageHead>
      <Loaded query={query}>
        {(inquiries) =>
          inquiries.length === 0 ? (
            <Empty title={t.none} text={t.noneText}>
              {create}
            </Empty>
          ) : (
            <ul className="divide-y divide-line rounded-xl border border-line">
              {inquiries.map((i) => (
                <li key={i.id} className="group relative grid gap-x-8 gap-y-3 p-5 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-mist sm:p-6 md:grid-cols-[1fr_1.2fr]">
                  <div>
                    <Link
                      href={`/patient/inquiries/${i.id}`}
                      className="font-heading text-xl font-medium text-navy-950 outline-none group-hover:text-teal-700 after:absolute after:inset-0 focus-visible:after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                    >
                      {treatment(i.treatmentSlug, i.treatmentName)}
                    </Link>
                    <p className="mt-1 text-sm text-slate">
                      <span dir="ltr">{i.reference}</span> · {fill(t.sent, { date: when.date(i.createdAt) })}
                    </p>
                  </div>
                  <div>
                    <PatientStatus kind="inquiry" value={i.status} />
                    <p className="mt-1 text-sm leading-6 text-slate">{t.next[i.status]}</p>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </>
  );
}
