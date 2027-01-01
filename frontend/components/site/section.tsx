import type { ReactNode } from "react";
import type { ModelName } from "@/features/organ/atlas";
import { soft } from "@/i18n/names";
import { cn } from "@/lib/utils";
import { OrganPicture, Orbs } from "./decor";
import { Words } from "./words";

/** `glass` puts the content into a large bright window, `night` into a dark one. */
export function Section({ children, className, tone = "plain", id }: { children: ReactNode; className?: string; tone?: "plain" | "glass" | "night"; id?: string }) {
  if (tone === "plain") {
    return (
      <section id={id} className={cn("rests scroll-mt-20 py-16 md:py-24", className)}>
        <div className="page-width">{children}</div>
      </section>
    );
  }
  return (
    <section id={id} className="rests scroll-mt-20 px-2 sm:px-3">
      <div className={cn("window py-16 md:py-24", tone === "night" && "window-night", className)}>
        <Orbs night={tone === "night"} />
        <div className="page-width">{children}</div>
      </div>
    </section>
  );
}

export function SectionHeading({ title, text, action, className }: { title: string; text?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 md:mb-14", className)}>
      <div className="max-w-3xl">
        <h2 data-reveal="words" className="display text-[2.1rem] md:text-5xl lg:text-[3.5rem]">
          <Words text={title} />
        </h2>
        {text && (
          <p data-reveal="" className="mt-4 max-w-2xl text-lg leading-7 text-ink-800">
            {text}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

/** The top of most pages: a bright window that begins underneath the header. */
export function PageIntro({ title, text, model, children }: { title: string; text?: string; model?: ModelName; children?: ReactNode }) {
  return (
    <div className="under-header rests px-2 sm:px-3">
      <div className="window">
        <Orbs />
        <div className="page-width relative pt-32 pb-12 md:pt-40 md:pb-16">
          {model && (
            <div aria-hidden="true" className="bob pointer-events-none absolute end-4 top-20 -z-10 hidden w-[min(24rem,30vw)] lg:block">
              <OrganPicture model={model} size="poster" className="enter-sharp w-full" />
            </div>
          )}
          <h1 className={cn("display enter-words max-w-4xl text-[2.5rem] sm:text-6xl lg:text-[4.75rem]", model && "lg:max-w-[62%]")}>
            <Words text={soft(title)} />
          </h1>
          {text && <p className={cn("enter mt-5 max-w-2xl text-lg leading-7 text-ink-800", model && "lg:max-w-[55%]")}>{text}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}

/** A label and its value, for example "Location: Kochi". */
export function Facts({ items, className }: { items: [string, ReactNode][]; className?: string }) {
  return (
    <dl className={cn("divide-y divide-line border-y border-line", className)}>
      {items.map(([label, value]) => (
        <div key={label} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3 text-sm">
          <dt className="text-slate">{label}</dt>
          <dd className="font-medium text-ink-900">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function BulletList({ items, tone = "plus" }: { items: string[]; tone?: "plus" | "minus" }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex gap-3 leading-6">
          <span aria-hidden="true" className={cn("mt-2 size-2 shrink-0 rounded-full", tone === "plus" ? "bg-brand-600 ring-4 ring-brand-100" : "border-2 border-chart-muted")} />
          {item}
        </li>
      ))}
    </ul>
  );
}
