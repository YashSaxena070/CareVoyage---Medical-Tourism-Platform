import { createHmac } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import axe from "axe-core";

const ROOT = join(__dirname, "../..");

const read = (path: string) => (existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), "utf8") : "");

/** All demo accounts share one password. The backend takes it from the same places: environment, .env, development settings. */
export const DEMO_PASSWORD =
  process.env.DEMO_PASSWORD ??
  /^DEMO_PASSWORD=(.+)$/m.exec(read("../.env"))?.[1].trim() ??
  /password: \$\{DEMO_PASSWORD:(.+)}/.exec(read("../backend/src/main/resources/application-dev.yml"))![1];

/** Fills in the first step of the sign-in page. */
export async function enterPassword(page: Page, email: string, password: string, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export async function signIn(page: Page, mailbox: string, next?: string) {
  await enterPassword(page, `${mailbox}@carevoyage.example`, DEMO_PASSWORD, next);
  await page.waitForURL((url) => url.pathname !== "/login");
}

/** Waits until the page shows its data instead of placeholders. The title may arrive after the first content. */
export async function settled(page: Page) {
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.locator("[data-slot=skeleton], [data-slot=spinner]")).toHaveCount(0);
  await expect(page).toHaveTitle(/\S/);
}

/** Errors that a visitor would not see, but that must not happen. */
export function watch(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`${page.url()} ${e.message}`));
  page.on("console", (m) => m.type() === "error" && problems.push(`${page.url()} ${m.text()}`));
  page.on("response", (r) => r.status() >= 400 && problems.push(`${page.url()} ${r.status()} ${new URL(r.url()).pathname}`));
  return problems;
}

/** Checks the page, or one part of it, against the WCAG rules that a program can test. */
export async function accessibilityProblems(page: Page, part = "html") {
  await page.evaluate(axe.source);
  return page.evaluate(async (within) => {
    const { violations } = await (window as unknown as { axe: typeof axe }).axe.run(document.querySelector(within)!, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"], resultTypes: ["violations"] });
    return violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} ${n.failureSummary?.split("\n")[1]?.trim()}`).join(" | ")}`);
  }, part);
}

/** How far the page is wider than the window. Zero on a page that fits a phone. */
export const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** The addresses of all pages, read from the folders of the app. Groups like (public) are no part of the address. */
export const ROUTES = readdirSync(join(ROOT, "app"), { recursive: true, encoding: "utf8" })
  .map((f) => f.replaceAll("\\", "/"))
  .filter((f) => /(^|\/)page\.tsx$/.test(f))
  .map((f) => `/${f.replace(/\(\w+\)\//g, "").replace(/\/?page\.tsx$/, "")}`)
  .filter((r) => !r.includes("[..."));
export const matches = (route: string, path: string) => new RegExp(`^${route.replace(/\[\w+]/g, "[^/]+")}$`).test(path);
/** The page behind an address. "/patients/new" belongs to its own page and not to "/patients/[id]". */
export const routeOf = (path: string) => ROUTES.filter((r) => matches(r, path)).sort((a, b) => a.split("[").length - b.split("[").length)[0];

/** Internal links of the page, without a language prefix, a query or a position. */
export async function links(page: Page) {
  const found = await page.locator("a[href^='/']").evaluateAll((all) => all.map((a) => a.getAttribute("href")!));
  return found.map((h) => h.split(/[?#]/)[0].replace(/^\/(fr|de|ar)(?=\/|$)/, "") || "/");
}

/** Emails to one address, the newest first. The containers send them to Mailpit, without a mail server the backend keeps them. */
async function emails(page: Page, to: string) {
  const kept = await page.request.get(`/api/v1/dev/outbox?recipient=${encodeURIComponent(to)}`);
  if (kept.ok()) return ((await kept.json()) as { title: string; body: string }[]).map((m) => `${m.title} ${m.body}`);
  const mailpit = process.env.E2E_MAILPIT ?? "http://localhost:8025";
  const found = await page.request.get(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
  return ((await found.json()) as { messages: { Subject: string; Snippet: string }[] }).messages.map((m) => `${m.Subject} ${m.Snippet}`);
}

/** The newest code that the system sent to this address. With a second code, name the first one, because emails take a moment. */
export async function emailedCode(page: Page, email: string, before?: string) {
  let code: string | undefined;
  await expect
    .poll(async () => {
      code = (await emails(page, email)).map((text) => /\b\d{6}\b/.exec(text)?.[0]).find((c) => c && c !== before);
      return code;
    })
    .toBeTruthy();
  return code!;
}

/** The code that an authenticator app shows now for the key of an account (RFC 6238). */
export function appCode(key: string) {
  const bits = [...key.replace(/\s/g, "")].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const secret = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const time = Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac("sha1", secret).update(time).digest();
  return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** Small valid files. */
export const passport = {
  name: "passport.png",
  mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"),
};
export const report = (name: string) => ({ name, mimeType: "application/pdf", buffer: Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n% ${name}\ntrailer<</Root 1 0 R>>\n%%EOF\n`) });
