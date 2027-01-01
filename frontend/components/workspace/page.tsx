import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The title of a page with the actions that belong to it. */
export function PageHead({ title, text, back, children }: { title: ReactNode; text?: ReactNode; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    // The bell and the account float above the end of the first line
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 lg:items-start">
      <div className="max-w-3xl min-w-0 lg:me-72">
        {back && (
          <Link href={back.href} className="mb-3 inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-brand-700 outline-none hover:text-brand-800 focus-visible:ring-3 focus-visible:ring-ring/50">
            <ArrowLeftIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
            {back.label}
          </Link>
        )}
        <h1 className="display text-[2.1rem] break-words sm:text-[2.75rem]">{title}</h1>
        {text && <div className="mt-2.5 leading-7 text-slate">{text}</div>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 lg:pt-16">{children}</div>}
    </div>
  );
}

/** A framed part of a page with its own heading. "flush" lets lists reach the frame. */
export function Panel({ title, text, action, children, className, flush }: { title?: ReactNode; text?: ReactNode; action?: ReactNode; children?: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={cn("sheet min-w-0 rounded-3xl", className)}>
      {(title || action) && (
        <div className={cn("flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-5 pt-5 sm:px-6", flush && "pb-4")}>
          <div className="min-w-0">
            <h2 className="text-xl font-medium tracking-tight text-ink-950">{title}</h2>
            {text && <p className="mt-1 max-w-2xl text-sm leading-6 text-slate">{text}</p>}
          </div>
          {action && <div className="flex flex-wrap gap-2">{action}</div>}
        </div>
      )}
      {children && <div className={cn(flush ? "border-t border-line" : "p-5 sm:px-6")}>{children}</div>}
    </section>
  );
}

/** Short facts side by side, each below its label. Empty ones are left out. */
export function Details({ items, className }: { items: [label: string, value: ReactNode][]; className?: string }) {
  const filled = items.filter(([, value]) => value || value === 0);
  if (filled.length === 0) return null;
  return (
    <dl className={cn("flex flex-wrap gap-x-8 gap-y-3 text-sm", className)}>
      {filled.map(([label, value]) => (
        <div key={label}>
          <dt className="text-slate">{label}</dt>
          <dd className="font-medium text-ink-900">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A list or a table with a heading, without a frame of its own. */
export function Section({ title, text, action, children }: { title: ReactNode; text?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 className="text-xl font-medium tracking-tight text-ink-950">{title}</h2>
          {text && <p className="mt-1 max-w-2xl text-sm leading-6 text-slate">{text}</p>}
        </div>
        {action && <div className="flex flex-wrap gap-2">{action}</div>}
      </div>
      {children}
    </section>
  );
}

/** A part of a long form: what it is about on the left, its fields on the right. */
export function FormGroup({ title, text, children }: { title: string; text?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-5 border-t border-line pt-7 first:border-0 first:pt-0 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <div>
        <h3 className="font-semibold">{title}</h3>
        {text && <p className="mt-1 text-sm leading-6 text-slate">{text}</p>}
      </div>
      <div className="grid items-start gap-5 sm:grid-cols-2 [&>fieldset]:sm:col-span-2">{children}</div>
    </section>
  );
}

const NOTICE = {
  info: "bg-brand-50 text-ink-900 ring-brand-700/15",
  warn: "bg-amber-50 text-amber-700 ring-amber-700/20",
  bad: "bg-red-50 text-red-700 ring-red-700/15",
  good: "bg-green-50 text-green-700 ring-green-700/15",
};

export function Notice({ tone = "info", title, children, className }: { tone?: keyof typeof NOTICE; title?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-2xl px-5 py-4 text-sm leading-6 ring-1 ring-inset", NOTICE[tone], className)}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={cn(title && "mt-1")}>{children}</div>}
    </div>
  );
}
