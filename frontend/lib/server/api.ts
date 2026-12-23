import "server-only";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { VersionView } from "@/types/api";

const BACKEND = process.env.BACKEND_URL ?? "http://127.0.0.1:8080";

type Params = Record<string, string | number | boolean | null | undefined>;

function address(path: string, params: Params = {}) {
  const url = new URL(`${BACKEND}/api/v1/public${path}`);
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  return url;
}

const known = { version: "", until: 0 };
let asking: Promise<string> | undefined;

/** The version of all public data, asked at most every two seconds. If the backend does not answer, the last one stays valid. */
async function currentVersion() {
  if (Date.now() < known.until) return known.version;
  asking ??= fetch(address("/version"), { cache: "no-store", signal: AbortSignal.timeout(2_000) })
    .then(async (r) => (r.ok ? ((await r.json()) as VersionView).version : known.version))
    .catch(() => known.version)
    .then((version) => {
      Object.assign(known, { version, until: Date.now() + 2_000 });
      asking = undefined;
      return version;
    });
  return asking;
}

/**
 * Answers are kept, because every page needs many of them. The version is part of the address, so a change in the administration starts
 * anew: a hospital that was taken off the website is gone for the next visitor. While the backend restarts, the copies stay in use.
 */
const read = async (path: string, params?: Params) => fetch(address(path, { ...params, version: await currentVersion() }), { headers: { Accept: "application/json" }, next: { revalidate: 3_600 } });

/** Reads public data. An unknown record shows the "not found" page. */
export async function publicData<T>(path: string, params?: Params): Promise<T> {
  const response = await read(path, params);
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`The backend answered ${response.status} for ${path}`);
  return response.json();
}

/** Like publicData, but for facts the page can do without. */
export const optionalData = <T>(path: string, params?: Params): Promise<T | null> =>
  read(path, params)
    .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
    .catch(() => null);

/** Asks the backend something about this visitor, so the answer must not be shared with others. */
export async function visitorData<T>(path: string): Promise<T | null> {
  const incoming = await headers();
  const forwarded: Record<string, string> = { Accept: "application/json" };
  for (const name of ["accept-language", "x-forwarded-for", process.env.GEO_COUNTRY_HEADER]) {
    const value = name && incoming.get(name);
    if (value) forwarded[name] = value;
  }
  return fetch(address(path), { headers: forwarded, cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
    .catch(() => null);
}
