"use client";

import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { OrganPicture, Orbs } from "@/components/site/decor";
import { Button } from "@/components/ui/button";
import { Journey } from "@/components/workspace/journey";
import { Metrics } from "@/components/workspace/metrics";
import { Notice, PageHead, Panel } from "@/components/workspace/page";
import { useAccount } from "@/components/workspace/session";
import { Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useLocale, useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { number } from "@/lib/format";
import type { NextAction, PatientDashboard } from "@/types/api";
import { CoordinatorCard } from "./coordinator-card";
import { PatientStatus } from "./shared";

/** One thing first: the most important step stands out, the others follow as a short list. */
function NextSteps({ actions }: { actions: NextAction[] }) {
  const t = useMessages("patient");
  const common = useMessages("common");
  const texts = t.actions as Record<string, { title: string; text: string; button: string } | undefined>;
  const [first, ...rest] = actions.map((a) => ({ link: a.link, ...(texts[a.code] ?? { title: a.title, text: a.detail, button: common.actions.details }) }));
  return (
    <section className="window window-night rounded-[2rem] px-6 py-8 text-white sm:p-10">
      <Orbs night />
      <OrganPicture model="dna" size="poster" className="bob absolute -end-10 -top-6 -z-10 hidden w-88 sm:block" />
      <h2 className="text-sm text-brand-200">{t.overview.next}</h2>
      {first ? (
        <div className="mt-3 sm:max-w-[68%]">
          <p className="text-3xl leading-tight font-medium tracking-tight sm:text-4xl">{first.title}</p>
          <p className="mt-3 leading-7 text-white/90">{first.text}</p>
          <Button asChild size="lg" className="mt-6 bg-white text-ink-950 hover:bg-brand-100">
            <Link href={first.link}>{first.button}</Link>
          </Button>
        </div>
      ) : (
        <p className="mt-3 text-xl leading-8 sm:max-w-[68%]">{t.overview.nextNone}</p>
      )}
      {rest.length > 0 && (
        <ul className="mt-8 grid gap-2">
          {rest.map((a, i) => (
            <li key={i}>
              <Link href={a.link} className="glass-light group flex items-center justify-between gap-4 rounded-2xl px-5 py-3.5 outline-none focus-visible:ring-3 focus-visible:ring-brand-300">
                <span className="font-medium">{a.title}</span>
                <ArrowRightIcon className="size-4 shrink-0 text-brand-200 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function PatientOverview() {
  const t = useMessages("patient");
  const locale = useLocale();
  const when = useWhen();
  const account = useAccount();
  const query = useApi<PatientDashboard>("/patient/dashboard", { refresh: 120_000 });
  return (
    <>
      <PageHead title={fill(t.overview.hello, { name: account.fullName })} text={query.data && fill(t.overview.number, { number: query.data.profile.patientNumber })} />
      <Loaded query={query}>
        {(d) => (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-6">
              <NextSteps actions={d.nextActions} />
              {d.nextConsultationAt && (
                <Panel title={t.overview.consultation}>
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <p>
                      <span className="block text-3xl font-medium tracking-tight text-ink-950">{when.longDate(d.nextConsultationAt)}</span>
                      <span className="mt-1 block text-slate">
                        {when.time(d.nextConsultationAt)} ({when.zone(d.nextConsultationAt)})
                      </span>
                    </p>
                    <Button asChild variant="outline">
                      <Link href="/patient/consultations">{t.overview.toConsultation}</Link>
                    </Button>
                  </div>
                </Panel>
              )}
              <Metrics
                className="grid-cols-1 sm:grid-cols-3 lg:grid-cols-3"
                items={[
                  { label: t.overview.inquiries, value: number(d.openInquiries, locale), href: "/patient/inquiries" },
                  { label: t.overview.quotations, value: number(d.activeQuotations, locale), href: "/patient/quotations" },
                  { label: t.overview.invoices, value: number(d.unpaidInvoices, locale), href: "/patient/invoices" },
                ]}
              />
              <CoordinatorCard writeLink />
            </div>
            <Panel title={t.overview.journey} text={fill(t.overview.caseId, { id: d.journey.caseId })} action={<PatientStatus kind="journey" value={d.journey.status} />} className="h-fit">
              {d.journey.status === "ON_HOLD" && <Notice tone="warn" title={t.overview.paused} className="mb-5" />}
              {d.journey.status === "CANCELLED" && <Notice title={t.overview.ended} className="mb-5" />}
              <Journey journey={d.journey} labels={t.stages} />
            </Panel>
          </div>
        )}
      </Loaded>
    </>
  );
}
