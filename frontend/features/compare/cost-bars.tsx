"use client";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useLocale, useMessages } from "@/i18n/client";
import { estimate, estimateRange } from "@/lib/format";
import type { CostRange } from "@/types/api";
import { PART_COLORS, typical, type Part } from "./parts";

/** One bar per country on the same scale. The table below lists the same figures as text. */
export function CostBars({ home, homeLabel, indiaLabel, parts, currency }: { home: CostRange | null; homeLabel: string; indiaLabel: string; parts: Part[]; currency: string }) {
  const t = useMessages("compare");
  const names = useMessages("planner").lines;
  const locale = useLocale();
  const india = parts.reduce((sum, p) => sum + typical(p.range), 0);
  const scale = Math.max(home ? typical(home) : 0, india);
  const width = (value: number) => `${(value / scale) * 100}%`;
  const show = (value: number) => estimate(value, currency, locale);

  return (
    <TooltipProvider delayDuration={100}>
      <figure data-reveal="bars" className="space-y-8">
        {home && (
          <Row label={homeLabel} value={show(typical(home))} note={t.typical}>
            <Segment name={homeLabel} range={estimateRange(home.min, home.max, currency, locale)} value={show(typical(home))} width={width(typical(home))} color="var(--ink-700)" last />
          </Row>
        )}
        <Row label={indiaLabel} value={show(india)} note={t.typical}>
          {parts.map((part, i) => (
            <Segment
              key={part.code}
              name={names[part.code]}
              value={show(typical(part.range))}
              range={estimateRange(part.range.min, part.range.max, currency, locale)}
              width={width(typical(part.range))}
              color={PART_COLORS[part.code]}
              last={i === parts.length - 1}
            />
          ))}
        </Row>
      </figure>
    </TooltipProvider>
  );
}

function Row({ label, value, note, children }: { label: string; value: string; note: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-6">
        <span className="text-lg font-medium text-ink-950">{label}</span>
        <span className="text-2xl font-medium tracking-tight text-ink-950 tabular-nums">
          {value} <span className="text-sm font-normal tracking-normal text-slate">{note}</span>
        </span>
      </div>
      <div className="border-s border-chart-muted">
        <div className="bar flex h-7 gap-0.5">{children}</div>
      </div>
    </div>
  );
}

function Segment({ name, value, range, width, color, last }: { name: string; value: string; range: string; width: string; color: string; last?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        aria-label={`${name}: ${value}`}
        style={{ width, background: color }}
        className={`h-7 min-w-1 cursor-default outline-none transition-[filter,width] duration-500 hover:brightness-110 focus-visible:ring-3 focus-visible:ring-ring/60 ${last ? "rounded-e-[5px]" : ""}`}
      />
      <TooltipContent className="flex-col items-start gap-0.5">
        <span className="text-sm font-semibold">{value}</span>
        <span>{name}</span>
        <span className="opacity-80">{range}</span>
      </TooltipContent>
    </Tooltip>
  );
}
