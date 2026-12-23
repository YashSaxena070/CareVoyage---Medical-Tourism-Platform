"use client";

import { Conversation } from "@/components/workspace/conversation";
import { PageHead, Panel } from "@/components/workspace/page";
import { useMessages } from "@/i18n/client";
import { CoordinatorCard } from "./coordinator-card";

export function Messages() {
  const t = useMessages("patient").messages;
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <div className="space-y-6">
        <CoordinatorCard />
        <Panel>
          <Conversation path="/patient/messages" patient />
        </Panel>
        <p className="text-sm text-slate">{t.urgent}</p>
      </div>
    </>
  );
}
