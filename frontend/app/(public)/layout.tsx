import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { Motion } from "@/components/site/motion";
import { AssistantWidget } from "@/features/assistant/assistant-widget";
import { MessagesProvider } from "@/i18n/client";
import { getDictionary, getLocale } from "@/lib/server/request";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const [{ common, catalogue, planner, assistant, stage }, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <MessagesProvider locale={locale} messages={{ common, catalogue, planner, assistant, stage }}>
      <div className="site flex flex-1 flex-col">
        <SiteHeader />
        <main id="content" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <SiteFooter />
      </div>
      <AssistantWidget />
      <Motion />
    </MessagesProvider>
  );
}
