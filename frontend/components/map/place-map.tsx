"use client";

import { MapIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { DemoTag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { useLocale, useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { kilometres, number } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MapPlace } from "@/types/api";
import { PIN } from "./pins";

/** Leaflet needs a window, and nobody should download it before asking for a map. */
export const LazyMap = dynamic(() => import("./leaflet-map"), { ssr: false, loading: () => <div className="h-88 animate-pulse rounded-2xl bg-mist" /> });

/** Places as a list and, after a click, on a map. The map server sees the address of the visitor, so it is never asked before that. */
export function PlaceMap({ places, className }: { places: MapPlace[]; className?: string }) {
  const t = useMessages("common").map;
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("space-y-5", className)}>
      <ol className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {places.map((p, i) => (
          <li key={`${p.kind}${p.name}`} className="flex items-start gap-3">
            <span aria-hidden="true" className={cn("mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold text-white", PIN[p.kind])}>
              {number(i + 1, locale)}
            </span>
            <div className="min-w-0">
              <p className="text-sm text-slate">{t.kinds[p.kind]}</p>
              <p dir="auto" className="font-medium break-words text-ink-950">
                {p.name}
              </p>
              {p.detail && (
                <p dir="auto" className="text-sm leading-6 text-slate">
                  {p.detail}
                </p>
              )}
              {p.distanceKm !== null && p.kind !== "HOSPITAL" && <p className="text-sm leading-6 text-slate">{fill(t.distance, { distance: kilometres(p.distanceKm, locale) })}</p>}
              {p.demo && (
                <p className="mt-1">
                  <DemoTag>{t.demo}</DemoTag>
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
      {open ? (
        <LazyMap places={places} />
      ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button type="button" variant="outline" onClick={() => setOpen(true)}>
            <MapIcon aria-hidden="true" />
            {t.show}
          </Button>
          <p className="min-w-56 flex-1 text-sm leading-6 text-slate">{t.text}</p>
        </div>
      )}
    </div>
  );
}
