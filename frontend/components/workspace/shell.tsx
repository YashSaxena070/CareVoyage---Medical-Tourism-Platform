"use client";

import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Logo } from "@/components/site/logo";
import { DemoTag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { AccountMenu } from "./account-menu";
import type { NavGroup } from "./navigation";
import { Notifications } from "./notifications";
import { SessionGate, useAccountIfReady } from "./session";

/** The light shows where you are. */
function RouteMenu({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const t = useMessages("workspace");
  const path = usePathname();
  const permissions = useAccountIfReady()?.permissions;
  const visible = groups.map((g) => ({ ...g, items: g.items.filter((i) => !i.permission || !permissions || permissions.includes(i.permission)) })).filter((g) => g.items.length > 0);
  const here = visible
    .flatMap((g) => g.items.map((i) => i.href))
    .filter((href) => path === href || path.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
  return (
    <nav aria-label={t.menu.title} className="space-y-5">
      {visible.map((group, i) => (
        <div key={group.title ?? i}>
          {group.title && <h2 className="mb-1.5 px-4 text-xs font-medium text-slate">{group.title}</h2>}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const current = item.href === here;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "group flex min-h-9 items-center gap-3 rounded-full px-4 py-1.5 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/60",
                      current ? "violet text-white shadow-soft" : "text-ink-800 hover:bg-brand-50 hover:text-brand-800",
                    )}
                  >
                    <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full transition-colors", current ? "bg-white ring-4 ring-white/30" : "bg-brand-300 group-hover:bg-brand-600")} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand({ area, demo }: { area: string; demo: boolean }) {
  const common = useMessages("common");
  return (
    <div>
      <Link href="/" aria-label="CareVoyage" className="inline-block rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <Logo />
      </Link>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate">
        {area}
        {demo && <DemoTag>{common.demo}</DemoTag>}
      </p>
    </div>
  );
}

export function Shell({ area, groups, demo, children }: { area: string; groups: NavGroup[]; demo: boolean; children: ReactNode }) {
  const t = useMessages("workspace");
  const common = useMessages("common");
  const [open, setOpen] = useState(false);
  return (
    <div className="workspace grid flex-1 lg:grid-cols-[17.5rem_minmax(0,1fr)]">
      <a href="#content" className="sr-only z-50 rounded-md bg-white px-4 py-2 focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:ring-3 focus:ring-ring/50">
        {common.skip}
      </a>
      <aside className="hidden p-3 pe-0 lg:block">
        <div className="sheet sticky top-3 h-[calc(100dvh-1.5rem)] space-y-7 overflow-y-auto rounded-[2rem] px-3 py-6 [scrollbar-width:thin]">
          <div className="px-4">
            <Brand area={area} demo={demo} />
          </div>
          <RouteMenu groups={groups} />
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="site-bar sticky top-3 z-30 mx-3 mt-3 flex h-14 items-center gap-3 rounded-full px-3 sm:mx-6 lg:ms-auto lg:w-fit lg:gap-1 lg:px-1.5">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t.menu.open}>
                <MenuIcon />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-76 gap-7 overflow-y-auto px-3 py-6" aria-describedby={undefined}>
              <SheetTitle className="sr-only">{t.menu.title}</SheetTitle>
              <div className="px-4">
                <Brand area={area} demo={demo} />
              </div>
              <RouteMenu groups={groups} onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
          <Link href="/" aria-label="CareVoyage" className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50 lg:hidden">
            <Logo />
          </Link>
          <div className="ms-auto flex items-center gap-1">
            <Notifications />
            <AccountMenu />
          </div>
        </header>
        <main id="content" className="mx-auto w-full max-w-[80rem] flex-1 px-4 py-8 sm:px-8 sm:py-10 lg:-mt-12 lg:pt-0">
          <SessionGate>{children}</SessionGate>
        </main>
      </div>
    </div>
  );
}
