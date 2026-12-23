import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { vi } from "vitest";
import { SessionGate, SessionProvider } from "@/components/workspace/session";
import { MessagesProvider } from "@/i18n/client";
import type { Locale } from "@/i18n/config";
import { dictionary as ar } from "@/i18n/ar";
import { dictionary as de } from "@/i18n/de";
import { dictionary as en, type Dictionary } from "@/i18n/en";
import { dictionary as fr } from "@/i18n/fr";
import { startSession } from "@/lib/api";
import type { AccountView, RoleCode } from "@/types/api";

export const DICTIONARIES = { en, fr, de, ar } as Record<Locale, Dictionary>;

/** The router of the page under test. next/navigation is replaced in tests/setup.ts. */
export const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() };

export const account = (role: RoleCode = "PATIENT", patch: Partial<AccountView> = {}): AccountView => ({
  id: "u1", email: "ana@example.com", fullName: "Ana Test", role, permissions: [], mfaEnabled: false, mfaMandatory: false, preferredLanguage: "en", timeZone: "Europe/London", ...patch,
});

interface Options {
  locale?: Locale;
  /** Signs this person in first. */
  as?: AccountView;
}

export function show(ui: ReactNode, { locale = "en", as }: Options = {}) {
  if (as) startSession({ status: "AUTHENTICATED", accessToken: "token-1", expiresInSeconds: 600, account: as, challengeToken: null });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const page = as ? (
    <SessionProvider role={as.role}>
      <SessionGate>{ui}</SessionGate>
    </SessionProvider>
  ) : (
    ui
  );
  const view = render(
    <QueryClientProvider client={client}>
      <MessagesProvider locale={locale} messages={DICTIONARIES[locale]}>
        {page}
      </MessagesProvider>
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), ...view };
}

export interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Record<string, string>;
  body: unknown;
}
type Reply = { status?: number; body?: unknown };
type Handler = unknown | ((call: Call) => unknown);

export const reply = (status: number, body: unknown = null): Reply & { reply: true } => ({ status, body, reply: true });
export const refuse = (status: number, code: string, detail = "", fieldErrors?: Record<string, string>) => reply(status, { status, code, detail, fieldErrors });

/** Plays the backend. Keys look like "POST /auth/login". An unexpected request fails the test. */
export function backend(routes: Record<string, Handler>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const url = new URL(input, "http://localhost");
      const call: Call = {
        method: init.method ?? "GET",
        path: url.pathname.replace("/api/v1", ""),
        query: url.searchParams,
        headers: init.headers as Record<string, string>,
        body: typeof init.body === "string" ? JSON.parse(init.body) : init.body,
      };
      calls.push(call);
      const key = `${call.method} ${call.path}`;
      if (!(key in routes)) throw new Error(`Unexpected request ${key}`);
      const handler = routes[key];
      const result = typeof handler === "function" ? await handler(call) : handler;
      const isReply = typeof result === "object" && result !== null && "reply" in result;
      const { status = 200, body = result } = isReply ? (result as Reply) : {};
      return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    }),
  );
  return { calls, to: (key: string) => calls.filter((c) => `${c.method} ${c.path}` === key) };
}
