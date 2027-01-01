"use client";

import { SendIcon } from "lucide-react";
import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAction, useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { MessageView } from "@/types/api";
import { Loaded } from "./state";

interface Props {
  /** The same address answers with the messages and takes a new one. */
  path: string;
  /** True when the patient is reading. Own messages stand on the other side. */
  patient: boolean;
  /** Helpers above the text field, for example a draft. */
  tools?: (setText: (text: string) => void) => ReactNode;
  /** The backend marks the messages as read when it hands them out. Badges elsewhere on the page can change then. */
  onRead?: () => void;
}

export function Conversation({ path, patient, tools, onRead }: Props) {
  const t = useMessages("workspace").conversation;
  const when = useWhen();
  const id = useId();
  const list = useRef<HTMLOListElement>(null);
  const [text, setText] = useState("");
  const query = useApi<MessageView[]>(path, { refresh: 15_000 });
  const send = useAction(() => api.post<MessageView>(path, { body: text.trim() }), { onDone: () => setText("") });
  const count = query.data?.length ?? 0;

  const tellRead = useEffectEvent(() => onRead?.());

  useEffect(() => {
    if (query.isSuccess) tellRead();
  }, [query.isSuccess]);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [count]);

  const submit = () => {
    if (text.trim() && !send.isPending) send.mutate();
  };
  return (
    <div className="space-y-5">
      <Loaded query={query}>
        {(messages) =>
          messages.length === 0 ? (
            <p className="rounded-lg bg-mist px-5 py-10 text-center text-slate">{t.empty}</p>
          ) : (
            <ol ref={list} aria-label={t.label} tabIndex={0} className="max-h-[60dvh] space-y-4 overflow-y-auto overscroll-contain rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              {messages.map((m) => {
                const own = m.fromPatient === patient;
                return (
                  <li key={m.id} className={cn("flex flex-col", own ? "items-end" : "items-start")}>
                    <p dir="auto" className={cn("max-w-[85%] rounded-xl px-4 py-3 leading-6 break-words whitespace-pre-line sm:max-w-[70%]", own ? "rounded-ee-sm bg-brand-50" : "rounded-es-sm bg-mist")}>
                      {m.body}
                    </p>
                    <p className="mt-1 px-1 text-xs text-slate">
                      {own && patient ? t.you : m.senderName}, {when.dateTime(m.sentAt)}
                    </p>
                  </li>
                );
              })}
            </ol>
          )
        }
      </Loaded>
      <form
        method="post"
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {tools?.(setText)}
        <label htmlFor={id} className="block text-sm font-medium">
          {t.write}
        </label>
        <Textarea id={id} dir="auto" rows={4} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.ctrlKey || e.metaKey) && submit()} />
        <Button type="submit" disabled={!text.trim() || send.isPending}>
          {send.isPending ? <Spinner /> : <SendIcon className="rtl:-scale-x-100" aria-hidden="true" />}
          {t.send}
        </Button>
      </form>
    </div>
  );
}
