"use client";

import { useWhen } from "@/hooks/use-when";
import { cn } from "@/lib/utils";
import type { JourneyStage, JourneyView } from "@/types/api";

/** The whole way from the registration to the last follow-up. Filled stops are behind the patient, the ring marks the present. */
export function Journey({ journey: { stages }, labels }: { journey: JourneyView; labels: Record<JourneyStage, { title: string; text: string }> }) {
  const when = useWhen();
  return (
    <ol className="relative">
      {stages.map((s, i) => {
        const done = s.state === "DONE";
        const current = s.state === "CURRENT";
        return (
          <li key={s.stage} aria-current={current ? "step" : undefined} className="relative pb-5 ps-8 last:pb-0">
            {i < stages.length - 1 && <span aria-hidden="true" className={cn("absolute start-[0.4375rem] top-3 -bottom-2 w-0.5", done ? "journey-draw bg-linear-to-b from-brand-400 to-brand-600" : "bg-brand-100")} />}
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-1 start-0 size-4 rounded-full border-2",
                done ? "border-brand-600 bg-brand-600" : current ? "border-[5px] border-brand-600 bg-white ring-4 ring-brand-100" : "border-chart-muted bg-white",
              )}
            />
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <p className={cn("text-sm", current ? "font-semibold text-ink-950" : done ? "font-medium text-ink-900" : "text-slate")}>{labels[s.stage].title}</p>
              {s.reachedAt && <p className="text-xs text-slate tabular-nums">{when.date(s.reachedAt)}</p>}
            </div>
            {current && labels[s.stage].text && <p className="mt-1 text-sm leading-6 text-slate">{labels[s.stage].text}</p>}
          </li>
        );
      })}
    </ol>
  );
}
