"use client";

import { SparkleIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useLocale, useMessages } from "@/i18n/client";
import { ApiError, publicApi } from "@/lib/api";
import type { CostExplanation } from "@/types/api";

/** Puts the figures above into sentences. The text can only contain numbers that are part of the comparison. */
export function ExplainComparison({ treatment, country, currency, hospital, companions }: { treatment: string; country: string; currency: string; hospital: string; companions: number }) {
  const t = useMessages("compare");
  const assistant = useMessages("assistant");
  const locale = useLocale();
  const [state, setState] = useState<{ pending?: boolean; result?: CostExplanation; error?: string }>({});

  const load = async () => {
    setState({ pending: true });
    try {
      const body = { treatment, country, currency, hospital: hospital || null, companions, language: locale };
      setState({ result: await publicApi.post<CostExplanation>("/ai/cost-explainer", body) });
    } catch (error) {
      setState({ error: error instanceof ApiError && error.status === 429 ? error.message : assistant.failed });
    }
  };

  if (state.result) {
    return (
      <div className="window enter-sharp basis-full p-7 sm:p-9">
        <p className="max-w-[68ch] text-lg leading-8 whitespace-pre-line">{state.result.text}</p>
        <p className="mt-5 text-sm text-ink-800">
          {state.result.generated && `${assistant.generated}. `}
          {assistant.notice}
        </p>
      </div>
    );
  }
  return (
    <div>
      <Button variant="outline" size="lg" onClick={load} disabled={state.pending}>
        {state.pending ? <Spinner /> : <SparkleIcon aria-hidden="true" />}
        {state.pending ? t.explaining : t.explain}
      </Button>
      {state.error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
    </div>
  );
}
