"use client";

import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useMessages } from "@/i18n/client";
import { Logo } from "./logo";
import type { NavItem } from "./nav-links";
import { SiteLink } from "./site-link";

export function MobileMenu({ items, account }: { items: NavItem[]; account: NavItem }) {
  const t = useMessages("common");
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="min-[75rem]:hidden" aria-label={t.menu}>
          <MenuIcon className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent className="gap-0 overflow-y-auto" aria-describedby={undefined}>
        <SheetTitle className="border-b border-line p-5">
          <span className="sr-only">{t.menu}</span>
          <Logo />
        </SheetTitle>
        <nav aria-label={t.nav.main} className="p-3">
          <ul>
            {items.map((item) => (
              <li key={item.href}>
                <SiteLink href={item.href} onClick={close} className="block rounded-md px-3 py-3 text-base font-medium text-navy-900 hover:bg-mist">
                  {item.label}
                </SiteLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto grid gap-2 border-t border-line p-5">
          <Button asChild>
            <SiteLink href="/consultation" onClick={close}>
              {t.actions.consultation}
            </SiteLink>
          </Button>
          <Button asChild variant="outline">
            <Link href={account.href}>{account.label}</Link>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
