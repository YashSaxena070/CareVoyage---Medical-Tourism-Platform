"use client";

import { ChevronDownIcon } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { useErrorText } from "@/components/form/fields";
import { Monogram } from "@/components/site/monogram";
import { SiteLink } from "@/components/site/site-link";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale, useMessages } from "@/i18n/client";
import { LOCALES, LOCALE_NAMES, type Locale } from "@/i18n/config";
import { fill } from "@/i18n/text";
import { saveLocale } from "@/lib/preferences";
import { endVisit, useAccountIfReady } from "./session";

export function AccountMenu() {
  const t = useMessages("workspace").menu;
  const locale = useLocale();
  const errorText = useErrorText();
  const account = useAccountIfReady();
  if (!account) return <Skeleton className="size-9 rounded-full" />;

  const leave = () => endVisit().catch((error: unknown) => toast.error(errorText(error)));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={fill(t.button, { name: account.fullName })} className="flex h-11 items-center gap-2.5 rounded-full px-1.5 pe-3 text-sm font-medium outline-none hover:bg-brand-50 focus-visible:ring-3 focus-visible:ring-ring/60 aria-expanded:bg-brand-50">
        <Monogram name={account.fullName} className="size-8 text-xs" />
        <span className="hidden max-w-48 truncate sm:block">{account.fullName}</span>
        <ChevronDownIcon className="size-4 text-slate" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <span className="block font-semibold text-ink-950">{account.fullName}</span>
          <span className="block truncate text-slate">{account.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/account">{t.account}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <SiteLink href="/">{t.website}</SiteLink>
        </DropdownMenuItem>
        {account.role === "PATIENT" && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs text-slate">{t.language}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={locale}
              onValueChange={(value) => {
                saveLocale(value as Locale);
                // The reading direction can change, which needs a new document
                window.location.reload();
              }}
            >
              {LOCALES.map((l) => (
                <DropdownMenuRadioItem key={l} value={l} lang={l}>
                  {LOCALE_NAMES[l]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void leave()}>{t.signOut}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
