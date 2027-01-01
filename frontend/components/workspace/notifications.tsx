"use client";

import { BellIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAction, useApi } from "@/hooks/use-api";
import { useLocale, useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { api } from "@/lib/api";
import { relative } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { NotificationFeed } from "@/types/api";
import { useAccountIfReady } from "./session";
import { BlockSkeleton } from "./state";

const PAGE = 8;

export function Notifications() {
  const t = useMessages("workspace").notifications;
  const locale = useLocale();
  const ready = useAccountIfReady() !== null;
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState(PAGE);
  const feed = useApi<NotificationFeed>(ready ? "/notifications" : null, { params: { size }, refresh: 60_000 });
  const readAll = useAction(() => api.post("/notifications/read-all"));
  const readOne = useAction((id: string) => api.post(`/notifications/${id}/read`));
  const unread = feed.data?.unread ?? 0;
  const count = unread > 99 ? "99+" : unread;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={fill(t.button, { count })}>
          <BellIcon className="size-5" />
          {unread > 0 && (
            <span aria-hidden="true" className="absolute end-1 top-1 grid min-w-4.5 place-items-center rounded-full bg-brand-600 px-1 text-[0.6875rem] leading-4.5 font-semibold text-white tabular-nums">
              {count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] gap-0 p-0">
        <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3">
          <h2 className="font-semibold">{t.title}</h2>
          {unread > 0 && (
            <Button variant="link" size="sm" className="h-auto px-0" disabled={readAll.isPending} onClick={() => readAll.mutate()}>
              {t.readAll}
            </Button>
          )}
        </div>
        <div className="max-h-[min(28rem,70dvh)] overflow-y-auto">
          {!feed.data && <div className="p-4"><BlockSkeleton rows={3} /></div>}
          {feed.data?.page.items.length === 0 && <p className="px-4 py-10 text-center text-sm text-slate">{t.empty}</p>}
          <ul className="divide-y divide-line">
            {feed.data?.page.items.map((n) => {
              const content = (
                <>
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-brand-600")} aria-hidden="true" />
                  <span className="min-w-0">
                    <span className={cn("block text-sm leading-5", !n.read && "font-semibold")}>{n.title}</span>
                    <span className="mt-0.5 line-clamp-2 text-sm leading-5 text-slate">{n.body}</span>
                    <span className="mt-1 block text-xs text-slate">{relative(n.createdAt, locale)}</span>
                  </span>
                </>
              );
              const style = "flex w-full gap-3 px-4 py-3 text-start outline-none hover:bg-mist focus-visible:bg-mist";
              const seen = () => !n.read && readOne.mutate(n.id);
              return (
                <li key={n.id}>
                  {n.link ? (
                    <Link
                      href={n.link}
                      className={style}
                      onClick={() => {
                        seen();
                        setOpen(false);
                      }}
                    >
                      {content}
                    </Link>
                  ) : (
                    <button type="button" className={style} onClick={seen}>
                      {content}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {feed.data && feed.data.page.totalItems > feed.data.page.items.length && size < 50 && (
            <div className="border-t border-line p-2 text-center">
              <Button variant="ghost" size="sm" onClick={() => setSize(size + PAGE)}>
                {t.older}
              </Button>
            </div>
          )}
        </div>
        <div className="border-t border-line px-4 py-3">
          <Link href="/account#emails" onClick={() => setOpen(false)} className="text-sm font-medium text-brand-700 hover:underline">
            {t.choose}
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
