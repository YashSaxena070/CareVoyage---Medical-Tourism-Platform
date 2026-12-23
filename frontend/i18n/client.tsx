"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Locale } from "./config";
import type { Dictionary } from "./en";

type Messages = Partial<Dictionary>;
const Context = createContext<{ locale: Locale; messages: Messages }>({ locale: "en", messages: {} });

/** Hands texts to client components. Give it only the parts that are used below it. Providers can be nested. */
export function MessagesProvider({ locale, messages, children }: { locale: Locale; messages: Messages; children: ReactNode }) {
  const outer = useContext(Context);
  const value = useMemo(() => ({ locale, messages: { ...outer.messages, ...messages } }), [locale, messages, outer.messages]);
  return <Context value={value}>{children}</Context>;
}

export const useLocale = () => useContext(Context).locale;

export function useMessages<K extends keyof Dictionary>(part: K): Dictionary[K] {
  const messages = useContext(Context).messages[part];
  if (!messages) throw new Error(`The texts "${part}" are missing. Add them to the MessagesProvider above this component.`);
  return messages as Dictionary[K];
}
