import { expect, test } from "@playwright/test";
import { settled } from "./support";

test("a visitor compares the costs in their own currency", async ({ page }) => {
  await page.goto("/compare?treatment=total-knee-replacement&country=GB&currency=GBP");
  await settled(page);
  const main = page.getByRole("main");
  await expect(main).toContainText("£");
  await expect(main).toContainText("₹");
  await expect(main, "benchmarks are never shown as offers").toContainText(/not a quotation/i);
  await expect(main, "every price has a source").toContainText(/Illustrative/);
});

test("the language of the visitor stays on the way through the website", async ({ page }) => {
  await page.goto("/ar/treatments");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await page.locator("main a[href^='/ar/treatments/']").first().click();
  await expect(page).toHaveURL(/\/ar\/treatments\/[\w-]+$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

test("search engines learn about all languages and stay out of private areas", async ({ page, request }) => {
  await page.goto("/treatments/total-knee-replacement");
  const languages = await page.locator("link[rel=alternate][hreflang]").evaluateAll((all) => all.map((l) => l.getAttribute("hreflang")));
  expect(languages.sort()).toEqual(["ar", "de", "en", "fr", "x-default"]);
  await expect(page.locator("meta[name=description]")).toHaveAttribute("content", /.{50,}/);
  expect(await (await request.get("/robots.txt")).text()).toMatch(/Disallow: \/patient/);
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/treatments/total-knee-replacement");
  expect((await request.get("/there-is-no-such-page")).status()).toBe(404);
});

test("a visitor asks for a call without an account", async ({ page }) => {
  await page.goto("/contact");
  await settled(page);
  const form = page.getByRole("main").locator("form").first();
  await form.locator("[name=fullName]").fill("Peter Test");
  await form.locator("[name=email]").fill(`peter.${Date.now()}@test.example`);
  await form.locator("textarea").fill("When is somebody on the phone?");
  for (const box of await form.getByRole("checkbox").all()) await box.check();
  await form.locator("[type=submit]").click();
  await expect(page.getByRole("main").getByText(/thank you/i)).toBeVisible();
});

test("the main menu fits in one line in all languages", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  for (const path of ["/", "/de", "/fr", "/ar"]) {
    await page.goto(path);
    const heights = await page.locator("header nav a").evaluateAll((links) => links.map((a) => Math.round(a.getBoundingClientRect().height)));
    expect(heights).toHaveLength(5);
    expect(Math.max(...heights), path).toBeLessThan(45);
  }
});

test("the menu works on a phone, and the keyboard reaches the content first", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /menu/i }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Hospitals" }).click();
  await expect(page).toHaveURL("/hospitals");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveAttribute("href", /^#/);
});
