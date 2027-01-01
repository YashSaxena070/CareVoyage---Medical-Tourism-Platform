"use client";

import { MessageCircleQuestionMarkIcon, SendIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SiteLink } from "@/components/site/site-link";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useLocale, useMessages } from "@/i18n/client";
import { ApiError, publicApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { AssistantAnswer, AssistantRequest } from "@/types/api";

interface Message {
  role: "USER" | "ASSISTANT";
  text: string;
  answer?: AssistantAnswer;
  failed?: boolean;
}

const MAX_TURNS = 11;

/** Only for questions about the service. Nothing is stored: closing the page ends the conversation. */
export function AssistantWidget() {
  const t = useMessages("assistant");
  const common = useMessages("common");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [messages, pending]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const ask = async (question: string) => {
    const clean = question.trim().slice(0, 1500);
    if (!clean || pending) return;
    const next: Message[] = [...messages, { role: "USER", text: clean }];
    setMessages(next);
    setText("");
    setPending(true);
    const turns = next.filter((m) => !m.failed).slice(-MAX_TURNS);
    const request: AssistantRequest = { messages: turns.map(({ role, text: body }) => ({ role, text: body.slice(0, 1500) })), language: locale };
    try {
      const answer = await publicApi.post<AssistantAnswer>("/ai/assistant", request);
      setMessages([...next, { role: "ASSISTANT", text: answer.answer, answer }]);
    } catch (error) {
      setMessages([...next, { role: "ASSISTANT", failed: true, text: error instanceof ApiError && error.status === 429 ? error.message : t.failed }]);
    } finally {
      setPending(false);
      input.current?.focus();
    }
  };

  const last = messages.at(-1)?.answer;
  return (
    <div className="no-print fixed end-4 bottom-4 z-40 flex flex-col items-end gap-3 sm:end-7 sm:bottom-7">
      {open && (
        <section
          role="dialog"
          aria-labelledby="assistant-title"
          onKeyDown={(e) => e.key === "Escape" && close()}
          className="flex h-[min(36rem,calc(100dvh-7rem))] w-[min(24rem,calc(100vw-2rem))] origin-bottom-right animate-in flex-col overflow-hidden rounded-3xl bg-white shadow-float ring-1 ring-line duration-300 fade-in-0 zoom-in-95 slide-in-from-bottom-4 rtl:origin-bottom-left"
        >
          <header className="violet flex items-start justify-between gap-3 px-5 py-4 text-white">
            <div>
              <h2 id="assistant-title" className="font-semibold">
                {t.title}
              </h2>
              <p className="mt-0.5 text-sm leading-5 text-white">{t.text}</p>
            </div>
            <button type="button" onClick={close} aria-label={common.close} className="-me-1.5 rounded-full p-1.5 text-white outline-none hover:bg-white/20 focus-visible:ring-3 focus-visible:ring-white/70">
              <XIcon className="size-4.5" />
            </button>
          </header>
          <div ref={list} aria-live="polite" className="flex-1 space-y-4 overflow-y-auto px-5 py-5 text-[0.9375rem] leading-6">
            <p className="rounded-xl rounded-ss-sm bg-mist px-4 py-3">{t.welcome}</p>
            {messages.length === 0 && (
              <ul className="space-y-2">
                {t.suggestions.map((s) => (
                  <li key={s}>
                    <button type="button" onClick={() => ask(s)} className="rounded-full border border-brand-600/40 px-3.5 py-1.5 text-start text-sm text-brand-700 outline-none hover:bg-brand-50 focus-visible:ring-3 focus-visible:ring-ring/50">
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {messages.map((message, i) => (
              <div key={i} className={cn("flex", message.role === "USER" && "justify-end")}>
                <div className={cn("max-w-[88%] rounded-xl px-4 py-3", message.role === "USER" ? "rounded-se-sm bg-brand-700 text-white" : message.failed ? "rounded-ss-sm bg-red-50 text-red-700" : "rounded-ss-sm bg-mist")}>
                  <p className="whitespace-pre-line">{message.text}</p>
                  {!!message.answer?.links.length && (
                    <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5">
                      {message.answer.links.map((link) => (
                        <SiteLink key={link.href} href={link.href} className="text-sm font-medium text-brand-700 underline underline-offset-4">
                          {link.label}
                        </SiteLink>
                      ))}
                    </p>
                  )}
                  {message.answer?.generated && <p className="mt-2 text-xs text-slate">{t.generated}</p>}
                </div>
              </div>
            ))}
            {pending && (
              <p className="flex items-center gap-2 text-sm text-slate">
                <Spinner /> {t.thinking}
              </p>
            )}
          </div>
          <form
            method="post"
            className="border-t border-line p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(text);
            }}
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={input}
                rows={1}
                value={text}
                maxLength={1500}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void ask(text);
                  }
                }}
                placeholder={t.placeholder}
                aria-label={t.placeholder}
                className="field-sizing-content max-h-32 min-h-10 flex-1 resize-none rounded-2xl border border-input px-3.5 py-2 text-[0.9375rem] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
              <Button type="submit" size="icon" aria-label={t.send} disabled={pending || !text.trim()}>
                <SendIcon className="rtl:-scale-x-100" />
              </Button>
            </div>
            <p className="mt-2 px-1 text-xs leading-4 text-slate">{last ? t.notice : t.text}</p>
          </form>
        </section>
      )}
      <button
        ref={trigger}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        className="violet group/ask flex h-14 items-center rounded-full px-[1.0625rem] text-white shadow-[0_18px_40px_-14px_rgb(40_30_160/0.7)] ring-2 ring-white/70 outline-none focus-visible:ring-4 focus-visible:ring-brand-400"
      >
        {open ? <XIcon className="size-5.5" aria-hidden="true" /> : <MessageCircleQuestionMarkIcon className="size-5.5 transition-transform duration-500 group-hover/ask:-rotate-12" aria-hidden="true" />}
        {/* The words slide out when the pointer or the keyboard reaches the button */}
        <span className={cn("max-w-0 overflow-hidden font-medium whitespace-nowrap opacity-0 transition-all duration-500 ease-out", !open && "group-hover/ask:max-w-64 group-hover/ask:ps-2.5 group-hover/ask:opacity-100 group-focus-visible/ask:max-w-64 group-focus-visible/ask:ps-2.5 group-focus-visible/ask:opacity-100")}>
          {t.open}
        </span>
      </button>
    </div>
  );
}
