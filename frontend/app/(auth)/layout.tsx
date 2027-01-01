import type { Metadata } from "next";
import type { ReactNode } from "react";
import { QueryProvider } from "@/components/query-provider";
import { OrganPicture, Orbs } from "@/components/site/decor";
import { Logo } from "@/components/site/logo";
import { SiteLink } from "@/components/site/site-link";
import { LanguageMenu } from "@/components/site/visitor-menu";
import { Words } from "@/components/site/words";
import { Toaster } from "@/components/ui/sonner";
import { MessagesProvider } from "@/i18n/client";
import { getDictionary, getLocale } from "@/lib/server/request";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const [{ common, auth }, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <MessagesProvider locale={locale} messages={{ common, auth }}>
      <div className="site grid flex-1 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="flex flex-col">
          <header className="flex items-center justify-between px-5 py-5 sm:px-10">
            <SiteLink href="/" aria-label="CareVoyage" className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <Logo />
            </SiteLink>
            <LanguageMenu key={locale} />
          </header>
          <main id="content" className="flex flex-1 justify-center px-5 pt-8 pb-16 sm:px-10 md:items-center">
            <div className="w-full max-w-md">
              <QueryProvider>{children}</QueryProvider>
            </div>
          </main>
        </div>
        <aside className="hidden p-3 ps-0 lg:block">
          <div className="window window-night sticky top-3 flex h-[calc(100svh-1.5rem)] min-h-[34rem] flex-col justify-end p-8 xl:p-12">
            <Orbs night />
            <OrganPicture model="dna" size="poster" className="bob absolute -end-[39%] -top-[7%] -z-10 w-[min(44rem,112%)] max-w-none" />
            <h2 className="display enter-words max-w-md text-4xl text-white! xl:text-[3.4rem]">
              <Words text={auth.side.title} />
            </h2>
            <ol className="mt-8 space-y-2">
              {auth.side.points.map((point, i) => (
                <li key={point} style={{ "--i": i + 2 } as React.CSSProperties} className="glass-light enter flex items-center gap-5 rounded-3xl px-5 py-4 leading-6 text-white">
                  <span aria-hidden="true" className="text-2xl font-medium tracking-tight text-brand-200 tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {point}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
      <Toaster />
    </MessagesProvider>
  );
}
