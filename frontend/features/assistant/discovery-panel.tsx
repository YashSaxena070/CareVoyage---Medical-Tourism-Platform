"use client";

import { useState } from "react";
import { HospitalCard, type SpecialtyIndex } from "@/components/site/cards";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
    <section aria-labelledby="discovery" className="mb-14 rounded-2xl border border-line bg-mist p-6 md:p-8">
      <h2 id="discovery" className="text-lg font-semibold">
        {t.discoverTitle}
      </h2>
      <p className="mt-1 text-slate">{t.discoverText}</p>
      <form
        method="post"
        className="mt-4 flex flex-wrap gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <Input value={query} maxLength={600} onChange={(e) => setQuery(e.target.value)} aria-labelledby="discovery" className="min-w-0 flex-1 basis-72 bg-white" />
        <Button type="submit" disabled={state.pending || query.trim().length < 3}>
          {state.pending && <Spinner />}
          {t.discoverSubmit}
        </Button>
      </form>
      <div aria-live="polite">
        {state.error && <p className="mt-4 text-sm text-red-700">{state.error}</p>}
        {state.result && (
          <div className="mt-6">
            <p className="max-w-[68ch] leading-7">{state.result.explanation}</p>
            {state.result.hospitals.length > 0 && (
              <ul className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {state.result.hospitals.map((h) => (
                  <li key={h.id}>
                    <HospitalCard hospital={h} specialties={specialties} />
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-5 text-sm text-slate">{t.notice}</p>
          </div>
        )}
      </div>
    </section>
  );
}
