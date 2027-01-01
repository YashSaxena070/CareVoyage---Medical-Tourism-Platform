"use client";

import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Metrics } from "@/components/workspace/metrics";
import { PageHead, Panel } from "@/components/workspace/page";
import { useAccount } from "@/components/workspace/session";
import { Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { number } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { WorkDashboard as Data } from "@/types/api";

/** The first page of every member of staff: a few numbers, then what needs attention, most urgent first. */
export function WorkDashboard({ path, children }: { path: string; children?: ReactNode }) {
  const account = useAccount();
  const when = useWhen();
  const query = useApi<Data>(path, { refresh: 60_000 });
  return (
    <>
      <PageHead title={`Hello ${account.fullName}`} text={when.longDate(new Date().toISOString())}>
        {children}
      </PageHead>
      <Loaded query={query}>
        {({ metrics, items }) => (
          <div className="space-y-8">
            <Metrics items={metrics.map((m) => ({ label: m.label, value: number(m.value), hint: m.hint, href: m.link }))} />
            <Panel title="Needs your attention" flush>
              {items.length === 0 ? (
                <p className="px-6 py-10 text-center text-slate">Everything is done for now.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {items.map((item, i) => (
                    <li key={`${item.code}${item.link}${i}`} className="group relative flex items-center gap-4 px-5 py-4 transition-colors hover:bg-mist sm:px-6">
                      <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full", item.urgent ? "bg-red-700" : "bg-chart-2")} />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink-950">
                          {item.link ? (
                            <Link href={item.link} className="outline-none group-hover:text-brand-700 after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset">
                              {item.title}
                            </Link>
                          ) : (
                            item.title
                          )}
                          {item.urgent && <span className="ms-2 text-sm font-medium text-red-700">Urgent</span>}
                        </p>
                        {item.detail && <p className="mt-0.5 text-sm leading-6 text-slate">{item.detail}</p>}
                      </div>
                      {item.at && <p className="hidden shrink-0 text-sm text-slate sm:block">{when.dateTime(item.at)}</p>}
                      <ArrowRightIcon className="size-4 shrink-0 text-slate group-hover:text-brand-700 rtl:rotate-180" aria-hidden="true" />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        )}
      </Loaded>
    </>
  );
}
