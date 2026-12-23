"use client";

import { useMutation, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { toast } from "sonner";
import { useErrorText } from "@/components/form/fields";
import { api } from "@/lib/api";

export type Params = Record<string, string | number | boolean | null | undefined>;

/** Loads something from the backend. Without a path nothing is loaded yet. */
export function useApi<T>(path: string | null, { params, refresh }: { params?: Params; refresh?: number } = {}): UseQueryResult<T> {
  return useQuery<T>({
    queryKey: ["api", path, params ?? null],
    queryFn: ({ signal }) => api.get<T>(path as string, { params, signal }),
    enabled: path !== null,
    refetchInterval: refresh,
    // A list keeps its old rows while a filter changes. Another record never shows the data of the last one.
    placeholderData: (previous, query) => (query?.queryKey[1] === path ? (previous as never) : undefined),
  });
}

/** Loads everything on the page again. One change often shows in several places. */
export function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ["api"] });
}

/** For buttons that change something: loads the page again and reports the result. */
export function useAction<V = void, R = unknown>(run: (value: V) => Promise<R>, { done, onDone }: { done?: string; onDone?: (result: R) => void } = {}) {
  const refresh = useRefresh();
  const errorText = useErrorText();
  return useMutation({
    mutationFn: run,
    onSuccess: async (result) => {
      await refresh();
      if (done) toast.success(done);
      onDone?.(result);
    },
    onError: (error) => {
      toast.error(errorText(error));
    },
  });
}
