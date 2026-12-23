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

/** The menu is a route too: every page is a stop, and the ring shows where you are. */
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
    <nav aria-label={t.menu.title} className="space-y-6">
      {visible.map((group, i) => (
        <div key={group.title ?? i}>
          {group.title && <h2 className="mb-1.5 ps-6 text-xs font-medium text-slate">{group.title}</h2>}
          <ul className="relative before:absolute before:inset-y-4 before:start-[5px] before:w-0.5 before:bg-line">
            {group.items.map((item) => {
              const current = item.href === here;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "relative flex min-h-9 items-center rounded-md py-1.5 ps-6 pe-3 text-sm outline-none transition-colors before:absolute before:top-1/2 before:-translate-y-1/2 before:rounded-full focus-visible:ring-3 focus-visible:ring-ring/50",
                      current ? "font-semibold text-navy-950 before:start-0 before:size-3 before:border-[3px] before:border-teal-600 before:bg-white" : "text-navy-800 before:start-[3px] before:size-1.5 before:bg-chart-muted hover:text-teal-700 hover:before:bg-teal-600",
                    )}
                  >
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
    <div className="grid flex-1 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a href="#content" className="sr-only z-50 rounded-md bg-white px-4 py-2 focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:ring-3 focus:ring-ring/50">
        {common.skip}
      </a>
      <aside className="hidden border-e border-line bg-mist lg:block">
        <div className="sticky top-0 max-h-dvh space-y-8 overflow-y-auto px-6 py-6">
          <Brand area={area} demo={demo} />
          <RouteMenu groups={groups} />
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-white px-4 sm:px-8">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="-ms-2 lg:hidden" aria-label={t.menu.open}>
                <MenuIcon />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 gap-8 overflow-y-auto p-6" aria-describedby={undefined}>
              <SheetTitle className="sr-only">{t.menu.title}</SheetTitle>
              <Brand area={area} demo={demo} />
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
        <main id="content" className="mx-auto w-full max-w-[76rem] flex-1 px-4 py-8 sm:px-8 sm:py-10">
          <SessionGate>{children}</SessionGate>
        </main>
      </div>
    </div>
  );
}
