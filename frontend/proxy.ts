import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, LOCALE_COOKIE, LOCALE_HEADER, PATH_HEADER, isLocale, localePath, matchLocale, splitPath, type Locale } from "@/i18n/config";
import { areaOf, homeOf, isRole } from "@/lib/roles";

const AUTH_PAGES = /^\/(login|register|verify-email|forgot-password|reset-password)(\/|$)/;
const ONE_YEAR = 31_536_000;

/**
 * Runs before every page: finds the language, sends people without a session to the sign-in page and adds the
 * content security policy. The redirects are only a convenience. The backend checks every request on its own.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const { locale: prefix, path } = splitPath(pathname);
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  const cookie = isLocale(saved) ? saved : null;

  const area = areaOf(path);
  const isPublic = !area && !AUTH_PAGES.test(path);
  const go = (target: string, query = search) => NextResponse.redirect(new URL(target + query, request.url));

  if (prefix && !isPublic) return remember(go(path), prefix);
  if (prefix === DEFAULT_LOCALE) return remember(go(path), prefix);

  let locale: Locale = prefix ?? cookie ?? matchLocale(request.headers.get("accept-language"));
  if (isPublic && !prefix && locale !== DEFAULT_LOCALE) return go(localePath(locale, path));

  if (area) {
    const role = request.cookies.get("cv_session")?.value;
    if (!isRole(role)) return go("/login", `?next=${encodeURIComponent(path + search)}`);
    if (area.roles && !area.roles.includes(role)) return go(homeOf(role), "");
    // Staff work in English, also on the account page that every role shares
    if (area.staff || role !== "PATIENT") locale = DEFAULT_LOCALE;
  }

  const headers = new Headers(request.headers);
  headers.set(LOCALE_HEADER, locale);
  headers.set(PATH_HEADER, path);

  // A prefetch only carries data, so it needs no policy and the page keeps its nonce
  const prefetch = request.headers.has("next-router-prefetch") || request.headers.get("purpose") === "prefetch";
  const policy = prefetch ? null : contentSecurityPolicy(Buffer.from(crypto.randomUUID()).toString("base64"));
  if (policy) headers.set("Content-Security-Policy", policy);

  const target = new URL(path + search, request.url);
  const response = prefix ? NextResponse.rewrite(target, { request: { headers } }) : NextResponse.next({ request: { headers } });
  if (policy) response.headers.set("Content-Security-Policy", policy);
  return isPublic && prefix && prefix !== cookie ? remember(response, prefix) : response;
}

function remember(response: NextResponse, locale: Locale) {
  response.cookies.set(LOCALE_COOKIE, locale, { path: "/", maxAge: ONE_YEAR, sameSite: "lax" });
  return response;
}

function contentSecurityPolicy(nonce: string) {
  const development = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https://tile.openstreetmap.org",
    "font-src 'self'",
    "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com",
    "frame-src 'self' blob: https://api.razorpay.com https://checkout.razorpay.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(process.env.SITE_URL?.startsWith("https://") ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export const config = {
  matcher: ["/((?!api/|_next/|.*\\.(?:svg|png|jpg|jpeg|webp|avif|ico|txt|xml|webmanifest|woff2|organ)$).*)"],
};
