"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useLocale } from "@/i18n/client";
import { startSession } from "@/lib/api";
import { useBrowserValue } from "@/lib/hooks";
import { safeNext } from "@/lib/roles";
import type { AuthResult } from "@/types/api";

/**
 * The address moves from one page to the next in this tab only. It must not appear in a log,
 * so the link in an email carries it behind the #, which a browser never sends to a server.
 */
const KEY = "cv_email";
export const rememberEmail = (email: string) => sessionStorage.setItem(KEY, email);
const fromLink = () => new URLSearchParams(window.location.hash.slice(1)).get("email");
export const usePendingEmail = () => useBrowserValue(() => fromLink() ?? sessionStorage.getItem(KEY) ?? "", "");

/** Opens the page somebody wanted to see, or the start page of the role. */
export function useAfterSignIn() {
  const router = useRouter();
  const locale = useLocale();
  return (result: AuthResult, next?: string) => {
    if (!result.account) return;
    startSession(result);
    sessionStorage.removeItem(KEY);
    const target = safeNext(next, result.account.role);
    // Staff areas exist in English only. Loading the page again also changes the text direction.
    if (result.account.role === "PATIENT" || locale === "en") router.replace(target);
    else window.location.assign(target);
  };
}

export function AuthHeading({ title, text }: { title: string; text?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="display text-[2.6rem] sm:text-5xl">{title}</h1>
      {text && <p className="mt-4 text-lg leading-7 text-ink-800">{text}</p>}
    </div>
  );
}
