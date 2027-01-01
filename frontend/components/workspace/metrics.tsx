import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface MetricTile {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  href?: string | null;
}

/** A few numbers next to each other. Each one opens the list behind it. */
export function Metrics({ items, className }: { items: MetricTile[]; className?: string }) {
  return (
    <ul className={cn("grid grid-cols-2 gap-3 lg:grid-cols-3", className)}>
      {items.map((m) => (
        <li key={m.label} className={cn("sheet relative rounded-3xl p-5 sm:p-6", m.href && "transition-[box-shadow,translate] duration-300 hover:-translate-y-0.5 hover:shadow-float has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/60")}>
          <p className="text-sm text-slate">
            {m.href ? (
              <Link href={m.href} className="outline-none after:absolute after:inset-0">
                {m.label}
              </Link>
            ) : (
              m.label
            )}
          </p>
          <p className="mt-2 text-[2.6rem] leading-none font-medium tracking-[-0.04em] text-ink-950 tabular-nums sm:text-5xl">{m.value}</p>
          {m.hint && <p className="mt-2 text-sm text-slate">{m.hint}</p>}
        </li>
      ))}
    </ul>
  );
}
