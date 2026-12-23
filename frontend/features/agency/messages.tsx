"use client";

import { useQueryClient } from "@tanstack/react-query";
import { SparklesIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { FormDialog } from "@/components/form/action-form";
import { SelectField, TextareaField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Conversation } from "@/components/workspace/conversation";
import { PageHead, Panel } from "@/components/workspace/page";
import { Empty, Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useUrlState } from "@/hooks/use-url-state";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { CONSULTATION_LANGUAGES, languageOptions } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { AgencyPatientDetail, ConversationView, DraftView } from "@/types/api";
import { draftSchema } from "@/validations/agency";

const PURPOSES = [
  { value: "GENERAL", label: "Answer a question" },
  { value: "DOCUMENTS_MISSING", label: "Ask for missing documents" },
  { value: "INQUIRY_UPDATE", label: "News about the inquiry" },
  { value: "CONSULTATION", label: "Consultation" },
  { value: "QUOTATION", label: "Quotation" },
  { value: "TRAVEL_PLAN", label: "Travel plan" },
  { value: "PAYMENT_REMINDER", label: "Payment reminder" },
  { value: "FOLLOW_UP", label: "Follow-up after the treatment" },
];

/** Suggests a message. A person always reads, changes and sends it. */
function DraftTool({ patientId, setText }: { patientId: string; setText: (text: string) => void }) {
  const { errors, optional } = useMessages("common");
  const [hint, setHint] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <FormDialog
        trigger={
          <Button type="button" variant="outline" size="sm">
            <SparklesIcon aria-hidden="true" />
            Suggest a text
          </Button>
        }
        title="Suggest a text"
        text="You can change the text before you send it. Do not enter medical details here."
        schema={draftSchema(errors)}
        values={{ purpose: "GENERAL", note: "", language: "" }}
        onSubmit={(v) => api.post<DraftView>("/ai/message-draft", { ...v, patientId })}
        submit="Suggest"
        onDone={(draft) => {
          setText(draft.body);
          setHint(draft.disclaimer);
        }}
      >
        {({ control }) => (
          <>
            <SelectField control={control} name="purpose" label="What is it about?" options={PURPOSES} />
            <TextareaField control={control} name="note" label="What should it say?" optional={optional} rows={3} maxLength={600} />
            <SelectField control={control} name="language" label="Language" placeholder="Language of the patient" options={languageOptions(CONSULTATION_LANGUAGES)} />
          </>
        )}
      </FormDialog>
      {hint && <p className="text-sm text-slate">{hint}</p>}
    </div>
  );
}

export function PatientConversation({ patientId }: { patientId: string }) {
  const client = useQueryClient();
  const read = () => {
    void client.invalidateQueries({ queryKey: ["api", "/agency/conversations"] });
    // Changed by hand, because loading the record again would leave another entry in the audit trail
    client.setQueryData<AgencyPatientDetail>(["api", `/agency/patients/${patientId}`, null], (old) => old && { ...old, summary: { ...old.summary, unreadMessages: 0 } });
  };
  return <Conversation key={patientId} path={`/agency/patients/${patientId}/messages`} patient={false} onRead={read} tools={(setText) => <DraftTool patientId={patientId} setText={setText} />} />;
}

export function MessageCentre() {
  const url = useUrlState();
  const when = useWhen();
  const chosen = url.get("patient");
  const query = useApi<ConversationView[]>("/agency/conversations", { refresh: 30_000 });
  return (
    <>
      <PageHead title="Messages" text="Patients read and answer in their own workspace. They are informed by email." />
      <Loaded query={query}>
        {(conversations) => {
          if (conversations.length === 0) return <Empty title="No conversations yet" text="Write to a patient from the patient's page." />;
          const current = conversations.find((c) => c.patientId === chosen);
          return (
            <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
              <nav aria-label="Conversations" className={cn("overflow-hidden rounded-xl border border-line", chosen && "max-lg:hidden")}>
                <ul className="max-h-[75dvh] divide-y divide-line overflow-y-auto">
                  {conversations.map((c) => (
                    <li key={c.patientId}>
                      <Link
                        href={`?patient=${c.patientId}`}
                        scroll={false}
                        aria-current={c.patientId === chosen ? "true" : undefined}
                        className={cn("block px-5 py-4 outline-none hover:bg-mist focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset", c.patientId === chosen && "bg-teal-50")}
                      >
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="truncate font-medium text-navy-950">{c.patientName}</span>
                          {c.lastMessageAt && <span className="shrink-0 text-xs text-slate">{when.relative(c.lastMessageAt)}</span>}
                        </span>
                        <span className="mt-1 flex items-center justify-between gap-3 text-sm text-slate">
                          <span dir="auto" className="truncate">
                            {c.lastMessage ?? "No messages yet"}
                          </span>
                          {c.unread > 0 && (
                            <span className="shrink-0 rounded-full bg-teal-700 px-1.5 text-xs leading-5 text-white tabular-nums">
                              {c.unread}
                              <span className="sr-only"> unread</span>
                            </span>
                          )}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              {chosen ? (
                <Panel
                  title={current?.patientName ?? "Conversation"}
                  text={current?.patientNumber}
                  action={
                    <>
                      <Button asChild variant="ghost" size="sm" className="lg:hidden">
                        <Link href="/coordinator/messages">All conversations</Link>
                      </Button>
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/coordinator/patients/${chosen}`}>Open the patient</Link>
                      </Button>
                    </>
                  }
                >
                  <PatientConversation patientId={chosen} />
                </Panel>
              ) : (
                <Empty title="Choose a conversation" className="max-lg:hidden" />
              )}
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
