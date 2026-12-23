import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Section({ children, className, tone = "plain", id }: { children: ReactNode; className?: string; tone?: "plain" | "mist" | "tint"; id?: string }) {
  return (
    <section id={id} className={cn("py-16 md:py-24", tone === "mist" && "bg-mist", tone === "tint" && "bg-teal-50", className)}>
      <div className="page-width">{children}</div>
    </section>
  );
}

export function SectionHeading({ title, text, action, className }: { title: string; text?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-4", className)}>
      <div className="max-w-2xl">
        <h2 className="display text-3xl md:text-[2.5rem]">{title}</h2>
        {text && <p className="mt-3 text-lg leading-7 text-slate">{text}</p>}
      </div>
      {action}
    </div>
  );
}

/** The top of every page except the home page. */
export function PageIntro({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="border-b border-line bg-mist">
      <div className="page-width py-12 md:py-16">
        <h1 className="display max-w-3xl text-4xl md:text-5xl">{title}</h1>
        {text && <p className="mt-4 max-w-2xl text-lg leading-7 text-slate">{text}</p>}
        {children}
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
          <dd className="font-medium text-navy-900">{value}</dd>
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
          <span aria-hidden="true" className={cn("mt-2.5 h-0.5 w-3 shrink-0 rounded-full", tone === "plus" ? "bg-teal-600" : "bg-chart-muted")} />
          {item}
        </li>
      ))}
    </ul>
  );
}
