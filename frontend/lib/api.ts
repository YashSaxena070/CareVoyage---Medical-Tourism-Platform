import type { AccountView, AuthResult } from "@/types/api";

const BASE = "/api/v1";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fieldErrors: Record<string, string> = {},
    readonly traceId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Params = Record<string, string | number | boolean | null | undefined>;
interface Options {
  params?: Params;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/**
 * The access token lives only in this module, never in storage that a script could read later.
 * After a reload the httpOnly refresh cookie brings a new one.
 */
let session: { token: string; expiresAt: number; account: AccountView | null } | null = null;
let restoring: Promise<AuthResult | null> | null = null;
const lost = new Set<() => void>();

export function startSession(result: AuthResult) {
  if (result.accessToken) session = { token: result.accessToken, expiresAt: Date.now() + (result.expiresInSeconds ?? 0) * 1000, account: result.account };
}

export function endSession() {
  session = null;
}

/** The signed-in person while the token is still good, for example right after signing in. */
export const activeAccount = () => (session && session.expiresAt > Date.now() ? session.account : null);

export const onSessionLost = (listener: () => void) => {
  lost.add(listener);
  return () => void lost.delete(listener);
};

const readCookie = (name: string) =>
  document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);

/** True when a refresh cookie probably exists. The cookie itself cannot be read by scripts. */
export const mayHaveSession = () => typeof document !== "undefined" && !!readCookie("cv_csrf");

/** Gets a new access token. Parallel calls share one request, and browser tabs wait for each other. */
export function restoreSession(): Promise<AuthResult | null> {
  restoring ??= locked(async () => {
    try {
      const result = await send<AuthResult>("POST", "/auth/refresh", { csrf: true });
      startSession(result);
      return result;
    } catch (error) {
      if (error instanceof ApiError && error.status > 0 && error.status < 500) {
        session = null;
        return null;
      }
      throw error;
    }
  }).finally(() => {
    restoring = null;
  });
  return restoring;
}

const locked = <T>(work: () => Promise<T>): Promise<T> => (navigator.locks ? (navigator.locks.request("cv-session", work) as Promise<T>) : work());

export async function signOut() {
  try {
    await send("POST", "/auth/logout", { csrf: true });
  } finally {
    session = null;
  }
}

function address(path: string, params?: Params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  const text = query.toString();
  return BASE + path + (text ? `?${text}` : "");
}

interface Send extends Options {
  body?: unknown;
  csrf?: boolean;
  token?: string;
  blob?: boolean;
}

async function send<T>(method: string, path: string, { body, params, signal, headers: more, csrf, token, blob }: Send = {}): Promise<T> {
  const headers: Record<string, string> = { ...more, Accept: blob ? "*/*" : "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (csrf) headers["X-CSRF-Token"] = readCookie("cv_csrf") ?? "";
  const form = body instanceof FormData;
  if (body !== undefined && !form) headers["Content-Type"] = "application/json";
  let response: Response;
  try {
    response = await fetch(address(path, params), { method, headers, signal, credentials: "same-origin", body: form ? body : body === undefined ? undefined : JSON.stringify(body) });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "NETWORK", "We could not reach the server. Check your connection and try again.");
  }
  if (!response.ok) throw await problem(response);
  if (response.status === 204 || response.status === 205) return null as T;
  if (blob) return { blob: await response.blob(), filename: filename(response) } as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}

async function problem(response: Response) {
  const text = await response.text().catch(() => "");
  try {
    const body = JSON.parse(text);
    return new ApiError(response.status, body.code ?? "ERROR", body.detail ?? "Something went wrong.", body.fieldErrors ?? {}, body.traceId);
  } catch {
    return new ApiError(response.status, "ERROR", "Something went wrong on our side. Please try again in a moment.");
  }
}

const filename = (response: Response) => /filename="?([^";]+)"?/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "document.pdf";

/** Adds the access token, renews it when needed and repeats a call once if the server no longer accepted it. */
async function withSession<T>(method: string, path: string, options: Send = {}): Promise<T> {
  if (session && session.expiresAt - Date.now() < 15_000) await restoreSession();
  try {
    return await send<T>(method, path, { ...options, token: session?.token });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    if (!(await restoreSession())) {
      lost.forEach((listener) => listener());
      throw error;
    }
    return send<T>(method, path, { ...options, token: session?.token });
  }
}

export const api = {
  get: <T>(path: string, options?: Options) => withSession<T>("GET", path, options),
  post: <T>(path: string, body?: unknown, options?: Options) => withSession<T>("POST", path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: Options) => withSession<T>("PUT", path, { ...options, body }),
  delete: <T = null>(path: string, options?: Options) => withSession<T>("DELETE", path, options),
  file: (path: string) => withSession<{ blob: Blob; filename: string }>("GET", path, { blob: true }),
};

/** For the public website and the sign-in pages, which work without a session. */
export const publicApi = {
  get: <T>(path: string, options?: Options) => send<T>("GET", path, options),
  post: <T>(path: string, body?: unknown, options?: Options) => send<T>("POST", path, { ...options, body }),
};

/** Sends a file and reports the progress, which fetch() cannot do. */
export async function upload<T>(path: string, form: FormData, onProgress?: (percent: number) => void): Promise<T> {
  if (!session || session.expiresAt - Date.now() < 60_000) await restoreSession();
  return new Promise<T>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", BASE + path);
    request.setRequestHeader("Accept", "application/json");
    if (session) request.setRequestHeader("Authorization", `Bearer ${session.token}`);
    request.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    request.onerror = () => reject(new ApiError(0, "NETWORK", "The upload was interrupted. Check your connection and try again."));
    request.onload = async () => {
      const response = new Response(request.status === 204 ? null : request.responseText, { status: request.status });
      if (response.ok) resolve((request.responseText ? JSON.parse(request.responseText) : null) as T);
      else reject(await problem(response));
    };
    request.send(form);
  });
}

/** Saves a protected file, for example an invoice, under its own name. */
export async function download(path: string) {
  const { blob, filename: name } = await api.file(path);
  saveFile(blob, name);
}

export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
