import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface MetricTile {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  href?: string | null;
}

/** A few numbers in one frame. Each one opens the list behind it. */
export function Metrics({ items, className }: { items: MetricTile[]; className?: string }) {
  return (
    <ul className={cn("grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-white lg:grid-cols-3", className)}>
      {items.map((m) => (
        // The outer edges of these lines lie under the frame, so any number of tiles looks complete
        <li key={m.label} className={cn("relative -me-px -mb-px border-e border-b border-line p-5", m.href && "transition-colors hover:bg-mist")}>
          <p className="text-sm text-slate">
            {m.href ? (
              <Link href={m.href} className="outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset">
                {m.label}
              </Link>
            ) : (
              m.label
            )}
          </p>
          <p className="mt-1 font-heading text-4xl font-medium text-navy-950">{m.value}</p>
          {m.hint && <p className="mt-1 text-sm text-slate">{m.hint}</p>}
        </li>
      ))}
    </ul>
  );
}
