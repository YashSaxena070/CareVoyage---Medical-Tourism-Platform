"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useUrlState } from "@/hooks/use-url-state";
import { cn } from "@/lib/utils";

export interface TabLink {
  /** The first tab has an empty key, because its address needs none. */
  key: string;
  label: string;
  count?: number;
}

export function useTab(tabs: TabLink[]) {
  const key = useUrlState().get("tab");
  return tabs.some((t) => t.key === key) ? key : tabs[0].key;
}

/** The parts of a large page. Each one has an address of its own. */
export function TabLinks({ label, tabs, current }: { label: string; tabs: TabLink[]; current: string }) {
  const path = usePathname();
  const strip = useRef<HTMLElement>(null);
  // On a phone the open part can lie outside the visible strip
  useEffect(() => {
    const nav = strip.current;
    const link = nav?.querySelector("[aria-current]");
    if (!nav || !link) return;
    const [outer, inner] = [nav.getBoundingClientRect(), link.getBoundingClientRect()];
    if (inner.left < outer.left) nav.scrollLeft += inner.left - outer.left - 24;
    else if (inner.right > outer.right) nav.scrollLeft += inner.right - outer.right + 24;
  }, [current]);
  return (
    <nav ref={strip} aria-label={label} className="mb-6 overflow-x-auto border-b border-line [scrollbar-width:none]">
      <ul className="flex min-w-max gap-7">
        {tabs.map((t) => (
          <li key={t.key}>
            <Link
              href={t.key ? `${path}?tab=${t.key}` : path}
              scroll={false}
              aria-current={t.key === current ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 border-b-2 border-transparent pt-1 pb-3 text-sm font-medium text-slate outline-none hover:text-navy-950 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                t.key === current && "border-teal-600 text-navy-950",
              )}
            >
              {t.label}
              {!!t.count && <span className="rounded-full bg-teal-700 px-1.5 text-xs leading-5 text-white tabular-nums">{t.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
