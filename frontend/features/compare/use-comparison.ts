"use client";

import { useRef, useState } from "react";
import { publicApi } from "@/lib/api";
import type { Comparison } from "@/types/api";

export interface CompareInput {
  treatment: string;
  country: string;
  currency: string;
  companions: number;
}

/** Keeps the last result on screen while a new one is loading. */
export function useComparison(input: CompareInput, initial: Comparison | null) {
  const [state, setState] = useState({ input, result: initial, pending: false, failed: false });
  const request = useRef<AbortController>(undefined);

  const update = async (change: Partial<CompareInput>) => {
    const next = { ...state.input, ...change };
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState((s) => ({ ...s, input: next, pending: true, failed: false }));
    try {
      const result = await publicApi.get<Comparison>("/public/compare", { params: { ...next }, signal: controller.signal });
      setState({ input: next, result, pending: false, failed: false });
    } catch {
      if (!controller.signal.aborted) setState((s) => ({ ...s, pending: false, failed: true }));
    }
  };
  return { ...state, update };
}
