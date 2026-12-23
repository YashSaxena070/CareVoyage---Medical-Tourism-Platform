import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The route that runs through the whole product: stations on one line. */
export function JourneyLine({ steps, className }: { steps: { title: string; text: string; note?: string; icon?: ReactNode }[]; className?: string }) {
  return (
    <ol className={cn("relative grid gap-y-9 md:grid-cols-3 md:gap-x-10 md:gap-y-14", className)}>
      {steps.map((step, i) => (
        <li key={step.title} className="relative ps-10 md:ps-0 md:pt-10">
          {/* The line leads to the next station, and in a row of three to the end of the row */}
          {i < steps.length - 1 && <span aria-hidden="true" className="absolute start-[0.6875rem] top-6 -bottom-12 w-0.5 bg-teal-100 md:hidden" />}
          {i < steps.length - 1 && (
            <span aria-hidden="true" className={cn("absolute top-[0.6875rem] hidden h-0.5 bg-teal-100 md:block md:start-6", i % 3 === 2 ? "md:end-0" : "md:-end-10")} />
          )}
          <span
            aria-hidden="true"
            className="absolute start-0 top-0 grid size-6 place-items-center rounded-full border-2 border-teal-600 bg-white text-[0.6875rem] leading-none font-semibold text-teal-700"
          >
            {i + 1}
          </span>
          <h3 className="text-lg font-semibold text-navy-950">{step.title}</h3>
          <p className="mt-1.5 leading-6 text-slate">{step.text}</p>
          {step.note && <p className="mt-2 text-sm font-medium text-teal-700">{step.note}</p>}
        </li>
      ))}
    </ol>
  );
}
