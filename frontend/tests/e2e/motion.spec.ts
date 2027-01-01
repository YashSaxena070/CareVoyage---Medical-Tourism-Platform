import { expect, test, type Page } from "@playwright/test";
import { accessibilityProblems, settled, watch } from "./support";

const stage = (page: Page) => page.locator(".stage");

/** How far the line of the note ends from the place that it belongs to. The model never stands still, so both are read at once. */
const distanceOfLine = (page: Page) =>
  page.evaluate(() => {
    const line = document.querySelector<SVGPathElement>(".stage-leader path"), place = document.querySelector(".organ-place[aria-pressed=true]");
    if (!line?.getTotalLength() || !place) return Infinity;
    const end = line.getPointAtLength(line.getTotalLength()).matrixTransform(line.getScreenCTM()!), box = place.getBoundingClientRect();
    return Math.hypot(end.x - box.left - box.width / 2, end.y - box.top - box.height / 2);
  });

/** The space between the text and the model, however somebody turns it, in pixels. */
const spaceBesideText = (page: Page) =>
  page.evaluate(() => {
    const text = [...document.querySelectorAll(".stage-intro, .stage-card")].find((part) => getComputedStyle(part).visibility === "visible")!.getBoundingClientRect();
    const picture = document.querySelector(".organ-picture")!, square = picture.getBoundingClientRect();
    const reach = Number(getComputedStyle(picture).getPropertyValue("--reach")) * square.width, middle = square.left + square.width / 2;
    return document.documentElement.dir === "rtl" ? text.left - middle - reach : middle - reach - text.right;
  });

/** Test machines have no graphics card. The website would show a still picture there, but one test wants to see the 3D view. */
const drawAnyway = (page: Page) =>
  page.addInitScript(() => {
    const start = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, kind: string, options?: object) => RenderingContext | null;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: object) {
      return start.call(this, kind, { ...options, failIfMajorPerformanceCaveat: false });
    } as typeof HTMLCanvasElement.prototype.getContext;
  });

test.describe("with motion", () => {
  test.use({ reducedMotion: "no-preference" });

  test("choosing the heart shows it with its treatments, a labelled price and a doctor", async ({ page }) => {
    const errors = watch(page);
    await drawAnyway(page);
    await page.goto("/");
    await settled(page);
    // The home page only shows the heart. The specialty opens on its own page.
    await expect(stage(page).locator(".stage-price, .stage-doctors, .stage-callout, .stage-dock, .organ-place")).toHaveCount(0);
    await page.getByRole("main").getByRole("link", { name: /^Cardiology/ }).first().click();
    await expect(page).toHaveURL("/treatments?specialty=cardiology");
    await expect(stage(page).getByRole("heading", { level: 1, name: "Cardiology" })).toBeVisible();
    await expect(stage(page).getByRole("heading", { name: "Coronary arteries" })).toBeVisible();
    await expect(stage(page)).toContainText(/Market estimate, not a quotation£[\d,]+ – £[\d,]+/);
    await expect(stage(page).getByRole("list", { name: "Speak to a specialist first" }).getByRole("link").first()).toHaveAttribute("href", /^\/doctors\/[\w-]+$/);
    if (await page.evaluate(() => document.createElement("canvas").getContext("webgl2") !== null)) {
      await expect(page.locator(".organ")).toHaveAttribute("data-live", "true");
      await expect.poll(() => distanceOfLine(page), "the line leads from the note to its place").toBeLessThan(3);
      await expect(stage(page).getByRole("button", { name: "Turn left" })).toBeVisible();
    }

    // Another treatment moves the light to another place, which is also a button on the model
    await stage(page).getByRole("button", { name: "Heart valve replacement" }).click();
    await expect(stage(page).getByRole("heading", { name: "Heart valves" })).toBeVisible();
    await expect(stage(page).getByRole("link", { name: "About this treatment" })).toHaveAttribute("href", "/treatments/heart-valve-replacement");
    await expect(stage(page).getByRole("button", { name: "Heart valves" })).toHaveAttribute("aria-pressed", "true");
    // The parts fly in for a moment. Cards further down light up on the way there, so only the stage counts here.
    await page.waitForTimeout(1500);
    expect(await accessibilityProblems(page, ".stage")).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("the list of treatments keeps the chosen specialty in its address", async ({ page }) => {
    await page.goto("/treatments");
    await stage(page).getByRole("list", { name: "Choose a specialty" }).getByRole("link", { name: "Orthopedics" }).click();
    await expect(page).toHaveURL("/treatments?specialty=orthopedics");
    await expect(page.getByRole("heading", { level: 1, name: "Orthopedics" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Orthopedics" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: /Coronary/ })).toHaveCount(0);
  });

  test("everything appears on the way down the page and stays", async ({ page }) => {
    await page.goto("/");
    await settled(page);
    const waiting = page.locator("[data-reveal]:not([data-shown])");
    expect(await waiting.count(), "texts further down wait until somebody comes").toBeGreaterThan(5);
    // The browser reports what has come into view with the next picture. The page can still grow on the way.
    const further = () =>
      page.evaluate(
        () =>
          new Promise<boolean>((done) => {
            window.scrollBy({ top: 500, behavior: "instant" });
            requestAnimationFrame(() => requestAnimationFrame(() => done(window.scrollY + window.innerHeight < document.documentElement.scrollHeight - 1)));
          }),
      );
    while (await further());
    await expect(waiting).toHaveCount(0);
  });

  test("a jump down the page ends at the right place, although the sections above have never been drawn", async ({ page }) => {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      await settled(page);
      await stage(page).getByRole("link", { name: "Compare costs" }).click();
      // The floating header needs these 80 pixels
      await expect.poll(() => page.locator("#costs").evaluate((section) => Math.round(section.getBoundingClientRect().top))).toBe(80);
    }
  });

  test("the page soon knows its real length, so that a jump to the end arrives there", async ({ page }) => {
    /** The difference between the length with the sections as they are now and with all of them drawn. */
    const mistake = () =>
      page.evaluate(() => {
        const sections = [...document.querySelectorAll<HTMLElement>(".rests")].map((section) => ({ section, before: section.style.contentVisibility }));
        const length = () => document.documentElement.scrollHeight;
        const known = length();
        for (const { section } of sections) section.style.contentVisibility = "visible";
        const real = length();
        for (const { section, before } of sections) section.style.contentVisibility = before;
        return Math.abs(real - known);
      });
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      await settled(page);
      await expect.poll(mistake, { timeout: 30_000 }).toBe(0);
      await page.keyboard.press("End");
      await expect.poll(() => page.evaluate(() => Math.round(document.documentElement.scrollHeight - window.innerHeight - window.scrollY))).toBe(0);
    }
  });

  test("texts show themselves when the scripts of the page never arrive", async ({ page }) => {
    await page.route(/\/_next\/static\/chunks\/.*\.js$/, (route) => route.abort());
    await page.goto("/");
    const words = page.locator("main h2[data-reveal=words]").first().locator(".word");
    await words.first().scrollIntoViewIfNeeded();
    await expect(words.last()).toHaveCSS("opacity", "0");
    await expect(words.last()).toHaveCSS("opacity", "1", { timeout: 15_000 });
  });

  test("one button stops all movement, also on the next page", async ({ page }) => {
    await page.goto("/");
    await settled(page);
    const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getTiming().iterations === Infinity).length);
    expect(await running()).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Pause all movement" }).click();
    await expect.poll(running).toBe(0);
    await page.goto("/how-it-works");
    await settled(page);
    await expect(page.locator("html")).toHaveAttribute("data-calm");
    await expect.poll(running).toBe(0);
    await page.goto("/");
    await page.getByRole("button", { name: "Start movement again" }).click();
    await expect.poll(running).toBeGreaterThan(0);
  });
});

test("people who prefer less motion see everything at once and nothing moves", async ({ page }) => {
  for (const path of ["/", "/treatments?specialty=neurology", "/how-it-works"]) {
    await page.goto(path);
    await settled(page);
    await page.waitForTimeout(300);
    const { hidden, moving } = await page.evaluate(() => ({
      hidden: [...document.querySelectorAll("[data-reveal]")].filter((e) => getComputedStyle(e).opacity !== "1").length,
      moving: document.getAnimations().filter((a) => a.playState === "running").map((a) => (a as CSSAnimation).animationName),
    }));
    expect({ path, hidden, moving }).toEqual({ path, hidden: 0, moving: [] });
  }
});

test("a model never covers the text next to it", async ({ page }) => {
  for (const [width, height] of [[1060, 900], [1280, 900], [1536, 730]] as const) {
    await page.setViewportSize({ width, height });
    for (const path of ["/", "/fr", "/ar", "/de/treatments/deep-brain-stimulation"]) {
      await page.goto(path);
      await settled(page);
      await expect.poll(() => spaceBesideText(page), `${path} at ${width} x ${height}`).toBeGreaterThan(10);
      if (path.includes("treatments")) continue;
      // The brain is one of the widest models
      await page.goto(`${path === "/" ? "" : path}/treatments?specialty=neurology`);
      await settled(page);
      await expect(stage(page)).toHaveAttribute("data-view", "overview");
      await expect.poll(() => spaceBesideText(page), `Neurology on ${path} at ${width} x ${height}`).toBeGreaterThan(10);
    }
  }
});

test("without WebGL a still picture does the same job", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  const errors = watch(page);
  await page.goto("/treatments?specialty=ophthalmology");
  await settled(page);
  await expect(page.locator(".organ")).toHaveAttribute("data-live", "false");
  await expect(page.locator(".organ-picture")).toBeVisible();
  await expect(stage(page).getByRole("button", { name: "Turn left" }), "a picture cannot be turned").toBeHidden();
  await stage(page).getByRole("button", { name: "Retina" }).click();
  await expect(stage(page).getByRole("heading", { name: "Retina" })).toBeVisible();
  expect(errors).toEqual([]);
});
