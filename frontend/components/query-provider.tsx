"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api";

/** Only failures that can pass on their own are worth a second try. */
const canPass = (error: Error) => !(error instanceof ApiError) || error.status === 0 || error.status >= 500;

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: (count, error) => count < 2 && canPass(error) } } }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
