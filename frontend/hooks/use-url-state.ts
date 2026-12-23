"use client";

import { usePathname, useSearchParams } from "next/navigation";

/** Filters live in the address, so that a filtered list can be reloaded, bookmarked and sent to a colleague. */
export function useUrlState() {
  const pathname = usePathname();
  const search = useSearchParams();
  const get = (key: string) => search.get(key) ?? "";
  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(search);
    if (!("page" in patch)) next.delete("page");
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
  };
  return { get, set };
}
