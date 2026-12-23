import { expect, test } from "@playwright/test";
import { settled, signIn } from "./support";

const HOMES = { "margaret.holloway": "/patient", "desk.palmgrove": "/hospital", "dr.elavumkal": "/doctor", coordinator: "/coordinator", travel: "/travel-partner", admin: "/admin" };
const DATA = { "/patient": "/patient/dashboard", "/hospital": "/hospital/dashboard", "/doctor": "/doctor/dashboard", "/coordinator": "/agency/dashboard", "/travel-partner": "/travel-partner/bookings", "/admin": "/admin/dashboard" };

for (const [mailbox, home] of Object.entries(HOMES)) {
  test(`${mailbox} works only in ${home}`, async ({ page }) => {
    await signIn(page, mailbox);
    await expect(page).toHaveURL(home);
    await settled(page);
    // Administrators can also look at the work of the agency
    const allowed = home === "/admin" ? [home, "/coordinator"] : [home];
    for (const area of Object.values(HOMES)) {
      await page.goto(area);
      await expect(page, area).toHaveURL(allowed.includes(area) ? area : home);
    }
    // The backend decides on its own, whatever the website shows
    const token = await page.evaluate(async () => {
      const csrf = /cv_csrf=([^;]+)/.exec(document.cookie)?.[1] ?? "";
      return (await (await fetch("/api/v1/auth/refresh", { method: "POST", headers: { "X-CSRF-Token": csrf } })).json()).accessToken as string;
    });
    for (const [area, path] of Object.entries(DATA)) {
      const answer = await page.request.get(`/api/v1${path}`, { headers: { Authorization: `Bearer ${token}` } });
      expect(answer.status(), path).toBe(allowed.includes(area) ? 200 : 403);
    }
  });
}

test("a visitor has to sign in first and then sees the page they wanted", async ({ page }) => {
  await page.goto("/patient/invoices");
  await expect(page).toHaveURL("/login?next=%2Fpatient%2Finvoices");
  await signIn(page, "margaret.holloway", "/patient/invoices");
  await expect(page).toHaveURL("/patient/invoices");
});

test("signing out ends the session in all tabs", async ({ page, context }) => {
  await signIn(page, "claire.dubois");
  const second = await context.newPage();
  await second.goto("/patient/documents");
  await settled(second);
  await page.getByRole("button", { name: /Claire Dubois/ }).click();
  await page.getByRole("menuitem", { name: /Sign out|Déconnexion|Se déconnecter/ }).click();
  await expect(page).not.toHaveURL(/\/patient/);
  await expect(second).not.toHaveURL(/\/patient/);
  expect((await page.request.get("/api/v1/patient/dashboard")).status()).toBe(401);
});

test("a wrong password says nothing about the account", async ({ page }) => {
  const messages: string[] = [];
  for (const email of [`nobody.${Date.now()}@test.example`, "travel.north@carevoyage.example"]) {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("not-the-password-1");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    messages.push(await page.getByRole("main").getByRole("alert").innerText());
  }
  expect(messages[0]).toBe(messages[1]);
});
