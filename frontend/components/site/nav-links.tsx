"use client";

import { cn } from "@/lib/utils";
import { SiteLink, useSitePath } from "./site-link";

export interface NavItem {
  href: string;
  label: string;
}

const isCurrent = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

export function NavLinks({ items, label }: { items: NavItem[]; label: string }) {
  const path = useSitePath();
  return (
    <nav aria-label={label} className="hidden min-[75rem]:block">
      <ul className="flex items-center gap-1">
        {items.map(({ href, label: text }) => (
          <li key={href}>
            <SiteLink
              href={href}
              aria-current={isCurrent(path, href) ? "page" : undefined}
              className={cn(
                "block rounded-full px-2 py-2 text-[0.9375rem] min-[82rem]:px-3 font-medium whitespace-nowrap text-ink-800 outline-none transition-colors hover:bg-brand-100 hover:text-ink-950 focus-visible:ring-3 focus-visible:ring-ring/50",
                "aria-[current=page]:bg-brand-100 aria-[current=page]:text-brand-800",
              )}
            >
              {text}
            </SiteLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
