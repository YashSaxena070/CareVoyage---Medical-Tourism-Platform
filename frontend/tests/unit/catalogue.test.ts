// @vitest-environment node
import { notFound } from "next/navigation";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

let version = "v1";
const asked: { path: string; init: RequestInit }[] = [];
const answers: Record<string, () => Response> = {
  "/api/v1/public/version": () => Response.json({ version }),
  "/api/v1/public/hospitals/known": () => Response.json({ name: "Known" }),
  "/api/v1/public/hospitals/gone": () => new Response(null, { status: 404 }),
};
const versions = () => asked.filter((a) => a.path.endsWith("/version")).length;
const last = () => new URL(asked.at(-1)!.path).searchParams.get("version");

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-23T08:00:00Z") });
  vi.resetModules();
  version = "v1";
  asked.length = 0;
  answers["/api/v1/public/version"] = () => Response.json({ version });
  vi.stubGlobal("fetch", async (url: URL, init: RequestInit) => {
    asked.push({ path: String(url), init });
    return answers[url.pathname]();
  });
});
afterEach(() => vi.useRealTimers());

it("keeps answers only for the current version of the catalogue", async () => {
  const { publicData } = await import("@/lib/server/api");
  await Promise.all([publicData("/hospitals/known"), publicData("/hospitals/known", { page: 1 })]);
  expect(versions()).toBe(1);
  expect(last()).toBe("v1");
  expect(asked.at(-1)!.init.next?.revalidate).toBeGreaterThan(0);
  expect(asked[0].init.cache).toBe("no-store");

  version = "v2";
  vi.advanceTimersByTime(1_000);
  await publicData("/hospitals/known");
  expect(last()).toBe("v1");
  vi.advanceTimersByTime(1_500);
  await publicData("/hospitals/known");
  expect(last()).toBe("v2");
  expect(versions()).toBe(2);
});

it("goes on with the last version while the backend restarts", async () => {
  const { publicData } = await import("@/lib/server/api");
  await publicData("/hospitals/known");
  answers["/api/v1/public/version"] = () => {
    throw new TypeError("fetch failed");
  };
  vi.advanceTimersByTime(5_000);
  await publicData("/hospitals/known");
  expect(last()).toBe("v1");
  answers["/api/v1/public/version"] = () => new Response(null, { status: 503 });
  vi.advanceTimersByTime(5_000);
  await publicData("/hospitals/known");
  expect(last()).toBe("v1");
});

it("shows the page for unknown addresses when a hospital is not public", async () => {
  vi.mocked(notFound).mockImplementation(() => {
    throw new Error("NOT_FOUND");
  });
  const { publicData, optionalData } = await import("@/lib/server/api");
  await expect(publicData("/hospitals/gone")).rejects.toThrow("NOT_FOUND");
  expect(await optionalData("/hospitals/gone")).toBeNull();
});
