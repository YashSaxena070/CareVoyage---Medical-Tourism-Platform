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
    <nav ref={strip} aria-label={label} className="-mx-1 mb-6 overflow-x-auto p-1 [scrollbar-width:none]">
      <ul className="flex w-max gap-1 rounded-full bg-white/75 p-1 shadow-soft">
        {tabs.map((t) => (
          <li key={t.key}>
            <Link
              href={t.key ? `${path}?tab=${t.key}` : path}
              scroll={false}
              aria-current={t.key === current ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/60",
                t.key === current ? "bg-ink-950 text-white" : "text-ink-800 hover:bg-brand-50 hover:text-brand-800",
              )}
            >
              {t.label}
              {!!t.count && <span className="rounded-full bg-brand-600 px-1.5 text-xs leading-5 text-white tabular-nums">{t.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
