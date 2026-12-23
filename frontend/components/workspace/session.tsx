"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useEffectEvent, type ReactNode } from "react";
import { activeAccount, onSessionLost, restoreSession, signOut } from "@/lib/api";
import { homeOf } from "@/lib/roles";
import type { AccountView, RoleCode } from "@/types/api";
import { LoadError, PageSkeleton } from "./state";

interface Session {
  account: AccountView | null;
  error: Error | null;
  retry: () => void;
}

const Context = createContext<Session>({ account: null, error: null, retry: () => {} });
const KEY = ["session"];
const CHANNEL = "cv-session";

/** The signed-in person. Pages can rely on it, because they start only when the session is ready. */
export function useAccount() {
  const { account } = useContext(Context);
  if (!account) throw new Error("useAccount works only on pages behind the sign-in.");
  return account;
}

/** The same for the frame around the pages, which is visible earlier. */
export const useAccountIfReady = () => useContext(Context).account;

/** Reads the account again, for example after the name or the time zone changed. */
export function useReloadAccount() {
  const client = useQueryClient();
  return async () => {
    client.setQueryData(KEY, (await restoreSession())?.account ?? null);
  };
}

/** Ends the session in every tab of this browser. */
export async function endVisit() {
  await signOut();
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage("signed-out");
  channel.close();
  // A new page load empties the memory of this tab, and "Back" does not lead into the private area
  window.location.replace("/login");
}

/** Brings the session back after a page load. The role comes from the cookie the server has read. */
export function SessionProvider({ role, children }: { role: RoleCode; children: ReactNode }) {
  const path = usePathname();
  const { data, error, refetch } = useQuery({
    queryKey: KEY,
    queryFn: async () => activeAccount() ?? (await restoreSession())?.account ?? null,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const leave = useEffectEvent(() => window.location.replace(`/login?next=${encodeURIComponent(path + window.location.search)}`));

  useEffect(() => {
    const stop = onSessionLost(() => leave());
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = () => window.location.replace("/login");
    return () => {
      stop();
      channel.close();
    };
  }, []);

  useEffect(() => {
    if (data === null) leave();
    else if (data && data.role !== role) window.location.replace(homeOf(data.role));
  }, [data, role]);

  return <Context value={{ account: data?.role === role ? data : null, error, retry: refetch }}>{children}</Context>;
}

/** Keeps a page back until its requests can carry a valid token. */
export function SessionGate({ children }: { children: ReactNode }) {
  const { account, error, retry } = useContext(Context);
  if (account) return children;
  return error ? <LoadError error={error} retry={retry} /> : <PageSkeleton />;
}
