import type { Metadata } from "next";
import type { ReactNode } from "react";
import { QueryProvider } from "@/components/query-provider";
import { Logo } from "@/components/site/logo";
import { SiteLink } from "@/components/site/site-link";
import { LanguageMenu } from "@/components/site/visitor-menu";
import { MessagesProvider } from "@/i18n/client";
import { getDictionary, getLocale } from "@/lib/server/request";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const [{ common, auth }, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <MessagesProvider locale={locale} messages={{ common, auth }}>
      <div className="grid flex-1 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="flex flex-col">
          <header className="flex items-center justify-between px-5 py-5 sm:px-10">
            <SiteLink href="/" aria-label="CareVoyage" className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <Logo />
            </SiteLink>
            <LanguageMenu key={locale} dark={false} />
          </header>
          <main id="content" className="flex flex-1 justify-center px-5 pt-8 pb-16 sm:px-10 md:items-center">
            <div className="w-full max-w-md">
              <QueryProvider>{children}</QueryProvider>
            </div>
          </main>
        </div>
        <aside className="hidden flex-col justify-center bg-navy-950 px-14 py-16 text-white lg:flex">
          <h2 className="max-w-sm font-heading text-[2.1rem] leading-[1.15] font-medium">{auth.side.title}</h2>
          <ol className="relative mt-10 max-w-sm space-y-8">
            <span aria-hidden="true" className="absolute start-[0.4375rem] top-3 bottom-5 w-0.5 bg-teal-300/40" />
            {auth.side.points.map((point) => (
              <li key={point} className="relative ps-10 text-lg leading-7 text-white/90">
                <span aria-hidden="true" className="absolute start-0 top-1.5 size-4 rounded-full border-2 border-teal-300 bg-navy-950" />
                {point}
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </MessagesProvider>
  );
}
