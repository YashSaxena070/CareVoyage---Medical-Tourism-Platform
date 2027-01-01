import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { QueryProvider } from "@/components/query-provider";
import { Toaster } from "@/components/ui/sonner";
import { MessagesProvider } from "@/i18n/client";
import { getAgency } from "@/lib/server/catalogue";
import { getDictionary, getLocale, getRole } from "@/lib/server/request";
import { areaName, navigationFor } from "./navigation";
import { SessionProvider } from "./session";
import { Shell } from "./shell";

/** The frame of every dashboard. The role decides the menu, so an administrator keeps the own menu on agency pages. */
export async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const role = await getRole();
  if (!role) redirect("/login");
  const [dictionary, locale, agency] = await Promise.all([getDictionary(), getLocale(), getAgency()]);
  const { common, auth, workspace, patient, catalogue } = dictionary;
  return (
    <MessagesProvider locale={locale} messages={role === "PATIENT" ? { common, auth, workspace, patient, catalogue } : { common, auth, workspace }}>
      <QueryProvider>
        <SessionProvider role={role}>
          <Shell area={areaName(role, dictionary)} groups={navigationFor(role, dictionary)} demo={agency.demo}>
            {children}
          </Shell>
        </SessionProvider>
      </QueryProvider>
      <Toaster />
    </MessagesProvider>
  );
}
