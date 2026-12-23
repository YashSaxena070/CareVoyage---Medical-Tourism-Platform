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
                "relative block rounded-md px-2.5 py-2 text-[0.9375rem] font-medium whitespace-nowrap text-navy-800 outline-none transition-colors hover:text-teal-700 focus-visible:ring-3 focus-visible:ring-ring/50",
                "aria-[current=page]:text-teal-700 aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-2.5 aria-[current=page]:after:-bottom-[1.1rem] aria-[current=page]:after:h-0.5 aria-[current=page]:after:bg-teal-600",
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
