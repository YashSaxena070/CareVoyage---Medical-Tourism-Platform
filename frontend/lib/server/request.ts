import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { DEFAULT_LOCALE, LOCALE_HEADER, PATH_HEADER, isLocale } from "@/i18n/config";
import { loadDictionary } from "@/i18n/dictionaries";
import { isRole } from "@/lib/roles";

/** The language that proxy.ts found for this request. */
export const getLocale = cache(async () => {
  const locale = (await headers()).get(LOCALE_HEADER);
  return isLocale(locale) ? locale : DEFAULT_LOCALE;
});

export const getDictionary = cache(async () => loadDictionary(await getLocale()));

/** The one-time password from the content security policy that proxy.ts wrote. The browser runs only scripts that carry it. */
export const getNonce = async () => /'nonce-([^']+)'/.exec((await headers()).get("content-security-policy") ?? "")?.[1];

/** The path without a language prefix. */
export const getPath = async () => (await headers()).get(PATH_HEADER) ?? "/";

const SESSION_COOKIE = "cv_session";
export const hasSession = async () => (await cookies()).has(SESSION_COOKIE);

/** The role this browser signed in with. It only decides which menu is drawn. The backend trusts the token alone. */
export async function getRole() {
  const role = (await cookies()).get(SESSION_COOKIE)?.value;
  return isRole(role) ? role : null;
}
