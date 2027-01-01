import { afterEach, describe, expect, it, vi } from "vitest";
import { date, dateTime, shortDate, days, estimate, estimateRange, fileSize, initials, joined, money, rateText, relative, zoneName } from "@/lib/format";
import { homeOf, safeNext } from "@/lib/roles";
import { dayIn, fromLocalInput, toLocalInput } from "@/lib/time";

const plain = (text: string) => text.replace(/\u00a0/g, " ");

describe("money", () => {
  it("shows exact amounts exactly", () => {
    expect(money(252002.5, "INR")).toBe("₹2,52,002.50");
    expect(money(2117, "GBP")).toBe("£2,117");
    expect(plain(money(2117.4, "EUR", "de"))).toBe("2.117,40 €");
    expect(plain(rateText("GBP", 0.0084))).toBe("£1 = ₹119.05");
  });

  it("rounds market estimates so that they do not look like an offer", () => {
    expect(estimate(4187.36, "GBP")).toBe("£4,190");
    expect(estimateRange(4187, 6120, "USD")).toBe("$4,190 – $6,120");
    expect(estimateRange(4187, 4188, "USD")).toBe("$4,190");
  });

  it("keeps amounts in one piece inside Arabic text", () => {
    expect(money(3020, "USD", "ar")).toMatch(/^\u2066.*3,020.*\u2069$/);
  });
});

it("separates words with the comma of the language", () => {
  expect(joined(["English", null, "Hindi"])).toBe("English, Hindi");
  expect(joined(["الإنجليزية", "الهندية"], "ar")).toBe("الإنجليزية، الهندية");
});

describe("dates", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("name the same day on the server and in every browser when the reader is unknown", () => {
    vi.stubEnv("TZ", "America/New_York");
    expect(new Date("2026-12-23T20:05:00Z").getHours()).toBe(15);
    expect(date("2026-12-23T20:05:00Z")).toBe("24 Dec 2026");
    expect(dateTime("2026-12-23T20:05:00Z")).toBe("24 Dec 2026, 01:35");
  });

  it("does not move calendar days between time zones", () => {
    expect(date("2026-12-23", "en", "America/Los_Angeles")).toBe("23 Dec 2026");
    expect(date("2026-12-23", "en", "Pacific/Auckland")).toBe("23 Dec 2026");
  });

  it("shows moments in the time zone of the reader", () => {
    expect(dateTime("2026-12-23T20:30:00Z", "en", "Asia/Kolkata")).toBe("24 Dec 2026, 02:00");
    expect(shortDate("2026-12-23T20:30:00Z", "en", "Asia/Kolkata")).toBe("24 Dec");
    expect(shortDate("2026-12-23T20:30:00Z", "de", "Europe/Berlin")).toBe("23. Dez.");
    expect(zoneName("Asia/Kolkata", "en")).toContain("5:30");
    expect(zoneName("Europe/London", "en", new Date("2026-12-25T11:00:00Z"))).toBe("GMT");
    expect(zoneName("Europe/London", "en", new Date("2026-07-01T11:00:00Z"))).toBe("GMT+1");
    expect(relative("2026-12-20T10:00:00Z", "en", Date.parse("2026-12-23T10:00:00Z"))).toBe("3 days ago");
  });

  it("uses the plural of the language", () => {
    expect([days(1), days(5), days(1, "de"), days(5, "de")].map(plain)).toEqual(["1 day", "5 days", "1 Tag", "5 Tage"]);
  });

  it("turns the clock of a place into the same moment everywhere", () => {
    expect(fromLocalInput("2026-12-24T09:30", "Asia/Kolkata")).toBe("2026-12-24T04:00:00.000Z");
    expect(fromLocalInput("2026-07-01T09:30", "Europe/London")).toBe("2026-07-01T08:30:00.000Z");
    // Two hours after the change to winter time
    expect(fromLocalInput("2026-10-25T03:00", "Europe/London")).toBe("2026-10-25T03:00:00.000Z");
    expect(toLocalInput("2026-12-24T04:00:00Z", "Asia/Kolkata")).toBe("2026-12-24T09:30");
    expect([fromLocalInput("", "Asia/Kolkata"), fromLocalInput("2026-12-24", "Asia/Kolkata"), fromLocalInput("2026-13-24T09:30", "Asia/Kolkata")]).toEqual(["", "", ""]);
    expect(dayIn("Asia/Kolkata", 1, new Date("2026-12-23T20:00:00Z"))).toBe("2026-12-25");
  });
});

it("shortens names and sizes", () => {
  expect(initials("Dr. Anand Elavumkal")).toBe("AE");
  expect(initials("Cher")).toBe("C");
  expect([fileSize(300), fileSize(48_000), fileSize(2_400_000)]).toEqual(["\u20661 KB\u2069", "\u206648 KB\u2069", "\u20662.4 MB\u2069"]);
});

describe("after signing in", () => {
  it("opens the page somebody wanted, but only in their own area", () => {
    expect(safeNext("/patient/invoices?page=2", "PATIENT")).toBe("/patient/invoices?page=2");
    expect(safeNext("/account", "DOCTOR")).toBe("/account");
    expect(safeNext("/admin/users", "PATIENT")).toBe(homeOf("PATIENT"));
  });

  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/unknown", "", null, undefined])("never leaves the website for %s", (next) => {
    expect(safeNext(next, "PATIENT")).toBe("/patient");
  });
});
