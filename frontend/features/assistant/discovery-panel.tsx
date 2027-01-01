"use client";

import { SparklesIcon } from "lucide-react";
import { useState } from "react";
import { HospitalCard, type SpecialtyIndex } from "@/components/site/cards";
import { Orbs } from "@/components/site/decor";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useLocale, useMessages } from "@/i18n/client";
import { ApiError, publicApi } from "@/lib/api";
import type { DiscoveryAnswer } from "@/types/api";

/** Turns a sentence into a search. It finds hospitals that offer something and never judges which one is better. */
export function DiscoveryPanel({ specialties }: { specialties: SpecialtyIndex }) {
  const t = useMessages("assistant");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [state, setState] = useState<{ pending?: boolean; result?: DiscoveryAnswer; error?: string }>({});

  const search = async () => {
    if (query.trim().length < 3) return;
    setState({ ...state, pending: true, error: undefined });
    try {
      setState({ result: await publicApi.post<DiscoveryAnswer>("/ai/hospital-discovery", { query: query.trim(), language: locale }) });
    } catch (error) {
      setState({ error: error instanceof ApiError && error.status === 429 ? error.message : t.failed });
    }
  };

  return (
    <section aria-labelledby="discovery" className="window window-night mb-14 p-7 sm:p-10">
      <Orbs night />
      <h2 id="discovery" className="display text-2xl text-white! md:text-4xl">
        {t.discoverTitle}
      </h2>
      <p className="mt-3 max-w-2xl leading-7 text-white/90">{t.discoverText}</p>
      <form
        method="post"
        className="mt-7 flex flex-wrap gap-2 rounded-[2rem] bg-white p-2 focus-within:ring-4 focus-within:ring-brand-400 sm:flex-nowrap"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <input value={query} maxLength={600} onChange={(e) => setQuery(e.target.value)} aria-labelledby="discovery" className="h-12 min-w-0 flex-1 basis-60 bg-transparent px-5 text-lg text-ink-950 outline-none" />
        <Button type="submit" size="lg" disabled={state.pending || query.trim().length < 3} className="max-sm:w-full">
          {state.pending ? <Spinner /> : <SparklesIcon aria-hidden="true" />}
          {t.discoverSubmit}
        </Button>
      </form>
      <div aria-live="polite">
        {state.error && <p className="mt-5 rounded-2xl bg-red-50 px-5 py-3 text-sm text-red-700">{state.error}</p>}
        {state.result && (
          <div className="enter-sharp mt-7">
            <p className="max-w-[68ch] text-lg leading-8 text-white">{state.result.explanation}</p>
            {state.result.hospitals.length > 0 && (
              <ul className="mt-7 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {state.result.hospitals.map((h) => (
                  <li key={h.id}>
                    <HospitalCard hospital={h} specialties={specialties} />
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-6 text-sm text-white/90">{t.notice}</p>
          </div>
        )}
      </div>
    </section>
  );
}
