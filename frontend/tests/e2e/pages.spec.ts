import { expect, test, type Page } from "@playwright/test";
import { accessibilityProblems, links, matches, overflow, ROUTES, routeOf, settled, signIn, watch } from "./support";

const DESKTOP = { width: 1280, height: 900 };
const PHONE = { width: 390, height: 844 };
/** Sizes at which nothing may stick out: a phone, a tablet, a small laptop. The last two are next to the width where the menu changes. */
const SIZES = [PHONE, { width: 768, height: 1024 }, { width: 1024, height: 768 }, { width: 1200, height: 800 }];

async function tooWide(page: Page, path: string) {
  const problems: string[] = [];
  for (const size of SIZES) {
    await page.setViewportSize(size);
    // Charts and tables need a moment to take their new size
    await page.waitForTimeout(150);
    const wide = await overflow(page);
    if (wide > 0) problems.push(`${path} is ${wide}px too wide for a window of ${size.width}px`);
  }
  return problems;
}

/** Every page of an area opens without errors, passes the accessibility rules and fits all screens. All its links lead to a page. */
async function inspect(page: Page, routes: string[]) {
  const errors = watch(page);
  const found = new Set<string>();
  const seen = new Set<string>();
  const problems: string[] = [];
  const visit = async (path: string) => {
    seen.add(path);
    await page.setViewportSize(DESKTOP);
    await page.goto(path);
    await settled(page);
    problems.push(...(await accessibilityProblems(page)).map((p) => `${path} ${p}`));
    (await links(page)).forEach((l) => found.add(l));
    problems.push(...(await tooWide(page, path)));
  };
  for (const route of routes.filter((r) => !r.includes("["))) await visit(route);
  // One record of each kind. Some pages belong to certain records only, like the editor of a draft: further records are opened until every page was seen.
  const kinds = routes.filter((r) => r.includes("["));
  const missing = () => kinds.filter((r) => ![...seen].some((l) => routeOf(l) === r));
  const fresh = (among: string[]) => [...found].find((l) => !seen.has(l) && among.includes(routeOf(l)));
  for (let more = 15; missing().length > 0; ) {
    const example = fresh(missing()) ?? (more-- > 0 ? fresh(kinds) : undefined);
    if (!example) break;
    await visit(example);
  }
  problems.push(...missing().map((r) => `no page links to ${r}`));
  for (const link of found) if (!ROUTES.some((r) => matches(r, link)) && !link.startsWith("/api/") && !/\.\w+$/.test(link)) problems.push(`${link} leads to no page`);
  expect([...problems, ...errors]).toEqual([]);
}

const PRIVATE = /^\/(patient|hospital|doctor|coordinator|travel-partner|admin|account)(\/|$)/;

test("public pages", async ({ page }) => {
  test.slow();
  await inspect(page, ROUTES.filter((r) => !PRIVATE.test(r)));
});

for (const locale of ["fr", "de", "ar"]) {
  test(`public pages in ${locale}`, async ({ page }) => {
    const problems: string[] = [];
    for (const path of ["", "/treatments", "/treatments/total-knee-replacement", "/compare", "/hospitals", "/hospitals/palmgrove-orthopaedic-kochi", "/doctors", "/how-it-works", "/faq", "/contact"]) {
      await page.setViewportSize(DESKTOP);
      await page.goto(`/${locale}${path}`);
      await settled(page);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      problems.push(...(await accessibilityProblems(page)).map((p) => `${path} ${p}`));
      problems.push(...(await tooWide(page, `/${locale}${path}`)));
    }
    expect(problems).toEqual([]);
  });
}

const AREAS: [string, string, string[]][] = [
  ["/patient", "margaret.holloway", ["/account"]],
  ["/hospital", "desk.samavani", []],
  ["/doctor", "dr.raghunath", []],
  ["/coordinator", "coordinator", []],
  ["/travel-partner", "travel", []],
  ["/admin", "admin", []],
];
for (const [area, mailbox, more] of AREAS) {
  test(`pages of ${area}`, async ({ page }) => {
    test.slow();
    await signIn(page, mailbox);
    await inspect(page, [...ROUTES.filter((r) => r === area || r.startsWith(`${area}/`)), ...more]);
  });
}
