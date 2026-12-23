// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";

function visit(path: string, { cookies = {}, language }: { cookies?: Record<string, string>; language?: string } = {}) {
  const headers = new Headers();
  if (language) headers.set("accept-language", language);
  const cookie = Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ");
  if (cookie) headers.set("cookie", cookie);
  const response = proxy(new NextRequest(`https://carevoyage.example${path}`, { headers }));
  return {
    to: response.headers.get("location")?.replace("https://carevoyage.example", ""),
    rewritten: response.headers.get("x-middleware-rewrite")?.replace("https://carevoyage.example", ""),
    locale: response.headers.get("x-middleware-request-x-cv-locale"),
    policy: response.headers.get("content-security-policy"),
    saved: response.cookies.get("cv_locale")?.value,
  };
}

describe("languages", () => {
  it("serves English without a prefix and other languages below their own address", () => {
    expect(visit("/treatments")).toMatchObject({ to: undefined, locale: "en" });
    expect(visit("/fr/treatments")).toMatchObject({ to: undefined, rewritten: "/treatments", locale: "fr", saved: "fr" });
    expect(visit("/ar")).toMatchObject({ rewritten: "/", locale: "ar" });
    expect(visit("/en/treatments?q=knee").to).toBe("/treatments?q=knee");
  });

  it("follows the browser once and the choice of the visitor after that", () => {
    expect(visit("/compare?country=FR", { language: "fr-CH, fr;q=0.9, en;q=0.5" }).to).toBe("/fr/compare?country=FR");
    expect(visit("/", { language: "pt-BR, de;q=0.4" }).to).toBe("/de");
    expect(visit("/", { language: "fr", cookies: { cv_locale: "en" } }).to).toBeUndefined();
    expect(visit("/", { cookies: { cv_locale: "tlh" } }).to).toBeUndefined();
  });

  it("keeps the address of dashboards and sign-in pages free of a prefix", () => {
    expect(visit("/de/login")).toMatchObject({ to: "/login", saved: "de" });
    expect(visit("/ar/patient/documents", { cookies: { cv_session: "PATIENT" } })).toMatchObject({ to: "/patient/documents", saved: "ar" });
    expect(visit("/patient", { cookies: { cv_session: "PATIENT", cv_locale: "ar" } }).locale).toBe("ar");
    expect(visit("/admin", { cookies: { cv_session: "SUPER_ADMIN", cv_locale: "ar" } }).locale).toBe("en");
  });

  it("shows the page behind a link in an email in the language of the browser", () => {
    expect(visit("/verify-email", { language: "de-AT, de;q=0.9" })).toMatchObject({ to: undefined, locale: "de" });
    expect(visit("/login", { language: "de", cookies: { cv_locale: "fr" } }).locale).toBe("fr");
    expect(visit("/patient", { language: "ar", cookies: { cv_session: "PATIENT" } }).locale).toBe("ar");
    expect(visit("/coordinator", { language: "ar", cookies: { cv_session: "AGENCY_COORDINATOR" } }).locale).toBe("en");
  });
});

describe("dashboards", () => {
  it("sends visitors to the sign-in page and remembers where they wanted to go", () => {
    expect(visit("/patient/invoices?page=2").to).toBe("/login?next=%2Fpatient%2Finvoices%3Fpage%3D2");
    expect(visit("/admin", { cookies: { cv_session: "GOD" } }).to).toBe("/login?next=%2Fadmin");
  });

  it.each([
    ["/admin", "PATIENT", "/patient"], ["/admin/users", "AGENCY_COORDINATOR", "/coordinator"], ["/coordinator", "HOSPITAL_ADMIN", "/hospital"],
    ["/patient", "DOCTOR", "/doctor"], ["/hospital/profile", "TRAVEL_PARTNER", "/travel-partner"], ["/doctor", "SUPER_ADMIN", "/admin"],
  ])("does not open %s for %s", (path, role, home) => {
    expect(visit(path, { cookies: { cv_session: role } }).to).toBe(home);
  });

  it("does not mistake public pages for dashboards", () => {
    expect(visit("/hospitals/palmgrove").to).toBeUndefined();
    expect(visit("/doctors").to).toBeUndefined();
  });
});

describe("content security policy", () => {
  it("allows only scripts with the key of this answer", () => {
    const [first, second] = [visit("/").policy!, visit("/").policy!];
    expect(first).toMatch(/script-src 'self' 'nonce-[\w+/=]{40,}' 'strict-dynamic';/);
    expect(first).not.toContain("unsafe-eval");
    expect(first).toContain("frame-ancestors 'none'");
    expect(first).toContain("object-src 'none'");
    expect(first).not.toBe(second);
  });
});
