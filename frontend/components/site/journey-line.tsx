import { cn } from "@/lib/utils";

/** The route that runs through the whole product: stations on one line that fills while the page scrolls. */
export function JourneyLine({ steps, className }: { steps: { title: string; text: string; note?: string }[]; className?: string }) {
  return (
    <div className={cn("timeline", className)}>
      <div aria-hidden="true" className="timeline-line">
        <span className="fill" />
        <span className="dot" />
      </div>
      <ol>
        {steps.map((step, i) => (
          <li key={step.title}>
            <div className="sheet flex gap-5 rounded-3xl p-5 sm:gap-7 sm:p-7">
              <span aria-hidden="true" className="text-shine w-[1.35em] shrink-0 text-4xl leading-none font-medium tracking-[-0.05em] tabular-nums sm:text-6xl">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <h3 className="text-lg leading-snug font-medium text-ink-950 sm:text-xl">{step.title}</h3>
                <p className="mt-1.5 leading-6 text-slate">{step.text}</p>
                {step.note && <p className="mt-3 inline-block rounded-full bg-brand-100 px-3 py-1 text-sm font-medium text-brand-800">{step.note}</p>}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
