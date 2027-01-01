import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { endSession } from "@/lib/api";
import { router } from "./render";

// A busy computer needs more than the usual second until a page appears
configure({ asyncUtilTimeout: 8_000 });

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => (typeof window === "undefined" ? "/" : window.location.pathname),
  useSearchParams: () => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search),
  redirect: vi.fn(),
  notFound: vi.fn(),
}));

if (typeof window !== "undefined") {
  // Parts of a real browser that jsdom does not have
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.ResizeObserver ??= Observer as unknown as typeof ResizeObserver;
  window.IntersectionObserver ??= Observer as unknown as typeof IntersectionObserver;
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.scrollTo ??= (() => {}) as typeof Element.prototype.scrollTo;
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => {};
}

beforeEach(() => {
  Object.values(router).forEach((action) => action.mockReset());
});

afterEach(() => {
  cleanup();
  endSession();
  vi.unstubAllGlobals();
  if (typeof document !== "undefined") {
    document.cookie.split("; ").forEach((c) => (document.cookie = `${c.split("=")[0]}=; path=/; max-age=0`));
    sessionStorage.clear();
  }
});
