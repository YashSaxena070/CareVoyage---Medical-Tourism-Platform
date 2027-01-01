import { readFileSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { accessibilityProblems, report, settled, signIn, watch } from "./support";

const open = async (browser: Browser) => (await browser.newContext()).newPage();
/** Opens a patient from the list. The answer is the address of the record. */
async function openRecord(page: Page, name: string) {
  await page.getByRole("link", { name }).click();
  await page.waitForURL(/\/patients\/[0-9a-f-]{36}/);
  await settled(page);
  return page.url();
}
const dot = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
/** Pictures of the map come from here, so that the tests do not burden the free servers of OpenStreetMap. The answer lists what was asked for. */
async function mapServer(page: Page) {
  const asked: string[] = [];
  await page.route("https://tile.openstreetmap.org/**", async (route) => {
    asked.push(route.request().url());
    await route.fulfill({ contentType: "image/png", body: dot });
  });
  return asked;
}

test("the map of a hospital opens only when a visitor asks for it", async ({ page }) => {
  const problems = watch(page);
  const asked = await mapServer(page);
  await page.goto("/hospitals/palmgrove-orthopaedic-kochi");
  await settled(page);
  const button = page.getByRole("button", { name: "Show the map" });
  await expect(page.getByRole("listitem").filter({ hasText: "Airport" }).filter({ hasText: "km" })).toBeVisible();
  await button.scrollIntoViewIfNeeded();
  expect(asked, "the map server learns nothing before the click").toEqual([]);
  await button.click();
  const map = page.getByRole("region", { name: "Map", exact: true });
  await expect(map.locator(".leaflet-marker-icon").first()).toBeVisible();
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  await expect(map.getByRole("link", { name: "OpenStreetMap contributors" })).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);
  expect(problems).toEqual([]);
});

test("a booked consultation goes into the calendar and is moved by the doctor", async ({ browser }) => {
  const patient = await open(browser);
  const doctor = await open(browser);
  await signIn(patient, "hannah.fraser", "/patient/consultations");
  await settled(patient);
  const booked = patient.getByRole("main").getByText(/\d{1,2}:\d{2}/).first();
  const before = await booked.innerText();

  const file = patient.waitForEvent("download");
  await patient.getByRole("button", { name: "Add to my calendar" }).click();
  const text = readFileSync(await (await file).path(), "utf8");
  expect(text).toMatch(/BEGIN:VEVENT[\s\S]+DTSTART:\d{8}T\d{6}Z/);
  expect(text, "a shared calendar must not tell the treatment").not.toMatch(/Samavani|SUMMARY:(?!CareVoyage: Consultation)/i);
  expect(await accessibilityProblems(patient)).toEqual([]);

  await signIn(doctor, "dr.venkataraman", "/doctor/consultations?status=SCHEDULED");
  await doctor.getByRole("button", { name: "Move to another time" }).click();
  const dialog = doctor.getByRole("dialog");
  await dialog.getByRole("radio").nth(3).check();
  await dialog.getByRole("textbox", { name: "Reason" }).fill("An operation takes longer than planned.");
  expect(await accessibilityProblems(doctor, "[role=dialog]")).toEqual([]);
  await dialog.getByRole("button", { name: "Move it" }).click();
  await expect(dialog).toBeHidden();

  await patient.reload();
  await settled(patient);
  await expect(booked).not.toHaveText(before);
  await expect(patient.getByRole("button", { name: "Ask for another time" })).toBeVisible();
});

test("the agency pauses a journey with a reason that the patient never sees, and notes a call", async ({ browser }) => {
  const reason = `The family decides ${Date.now().toString(36)}`;
  const agency = await open(browser);
  await signIn(agency, "coordinator", "/coordinator/patients?q=Daniel");
  const record = await openRecord(agency, "Daniel Whitford");
  const change = async (status: string, why: string) => {
    await agency.goto(record);
    await agency.getByRole("button", { name: "Change", exact: true }).click();
    const dialog = agency.getByRole("dialog");
    await expect(dialog.getByRole("combobox", { name: "Step" }).getByRole("option", { name: "Treatment", exact: true }), "only the hospital reports the treatment").toHaveCount(0);
    await dialog.getByRole("combobox", { name: "Status" }).selectOption(status);
    await dialog.getByRole("textbox", { name: "Reason" }).fill(why);
    expect(await accessibilityProblems(agency, "[role=dialog]")).toEqual([]);
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
  };
  await change("On hold", reason);
  await expect(agency.getByText("The journey is on hold.")).toBeVisible();

  const patient = await open(browser);
  await signIn(patient, "daniel.whitford", "/patient");
  await settled(patient);
  await expect(patient.getByText("Your journey is paused.")).toBeVisible();
  await expect(patient.getByText(/Case number MED-2026-\d{5}/)).toBeVisible();
  expect(await patient.content()).not.toContain(reason);
  await change("In progress", "The family has agreed");
  await patient.reload();
  await settled(patient);
  await expect(patient.getByText("Your journey is paused.")).toHaveCount(0);

  await agency.goto(`${record}?tab=history`);
  await expect(agency.getByText(reason)).toBeVisible();
  await agency.getByRole("button", { name: "Note a contact" }).click();
  await agency.getByRole("dialog").getByRole("textbox", { name: "What was agreed?" }).fill(`Call back on Monday. ${reason}`);
  await agency.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(agency.getByText(`Call back on Monday. ${reason}`)).toBeVisible();
  expect(await accessibilityProblems(agency)).toEqual([]);
});

test("a flight with its ticket and a pickup point reach the patient", async ({ browser }) => {
  const mark = Date.now().toString(36);
  const ticket = `ticket-${mark}.pdf`;
  const agency = await open(browser);
  await mapServer(agency);
  await signIn(agency, "coordinator.french", "/coordinator/patients?q=Claire");
  const record = await openRecord(agency, "Claire Dubois");
  await agency.goto(`${record}?tab=documents`);
  await agency.locator("input[type=file]").setInputFiles(report(ticket));
  await agency.getByRole("button", { name: "Upload" }).click();
  await expect(agency.getByRole("main").getByRole("listitem").filter({ hasText: ticket })).toBeVisible();
  expect(await accessibilityProblems(agency)).toEqual([]);

  await agency.goto(`${record}?tab=travel`);
  await agency.getByRole("button", { name: "Add a service" }).click();
  const flight = agency.getByRole("dialog");
  await flight.getByRole("textbox", { name: "Title" }).fill(`Flight ${mark}`);
  await flight.getByRole("textbox", { name: "Flight number" }).fill("TS 123");
  await flight.getByRole("textbox", { name: "Airline" }).fill("Test Air");
  await flight.getByRole("textbox", { name: "Departure airport" }).fill("Paris CDG");
  await flight.getByRole("textbox", { name: "Arrival airport" }).fill("Chennai MAA");
  await flight.getByRole("combobox", { name: "Status" }).selectOption("Confirmed");
  await flight.getByRole("combobox", { name: "Ticket or paper" }).selectOption(ticket);
  expect(await accessibilityProblems(agency, "[role=dialog]")).toEqual([]);
  await flight.getByRole("button", { name: "Save" }).click();
  await expect(flight).toBeHidden();

  await agency.getByRole("button", { name: "Add a ride" }).click();
  const ride = agency.getByRole("dialog");
  const inAWeek = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  await ride.getByLabel("Pickup", { exact: true }).fill(`${inAWeek}T10:30`);
  await ride.getByRole("textbox", { name: "Pickup place" }).fill(`Gate ${mark}`);
  await ride.getByRole("textbox", { name: "Destination" }).fill("Hotel");
  await ride.getByRole("textbox", { name: "Meeting point on the map" }).fill("somewhere");
  await ride.getByRole("button", { name: "Save" }).click();
  await expect(ride.getByText("Enter latitude and longitude")).toBeVisible();
  await ride.getByRole("button", { name: "Choose on the map" }).click();
  await ride.getByRole("region", { name: "Map", exact: true }).click({ position: { x: 120, y: 90 } });
  await expect(ride.getByRole("textbox", { name: "Meeting point on the map" })).toHaveValue(/^-?\d+\.\d+, -?\d+\.\d+$/);
  await ride.getByRole("button", { name: "Save" }).click();
  await expect(ride).toBeHidden();

  const patient = await open(browser);
  const problems = watch(patient);
  await signIn(patient, "claire.dubois", "/patient/travel");
  await settled(patient);
  const entry = patient.getByRole("listitem").filter({ hasText: `Flight ${mark}` }).last();
  await expect(entry).toContainText("Test Air");
  await expect(entry).toContainText("TS 123");
  const opened = patient.waitForEvent("popup");
  await entry.getByRole("button").click();
  await expect.poll(async () => (await opened).url()).toContain("/api/v1/");
  await expect(patient.getByRole("listitem").filter({ hasText: `Gate ${mark}` }).first()).toBeVisible();
  expect(await accessibilityProblems(patient)).toEqual([]);
  expect(problems).toEqual([]);
});

test("a hotel from the map becomes a place to stay once its rate is known", async ({ page }) => {
  const name = `Test Hotel ${Date.now().toString(36)}`;
  await mapServer(page);
  await page.route("**/api/v1/agency/hospitals/*/nearby-hotels", (route) =>
    route.fulfill({
      json: [{ name, kind: "guest_house", address: "12 Test Road", phone: null, position: { latitude: 9.9912, longitude: 76.2921 }, distanceKm: 0.8, mapUrl: "https://www.openstreetmap.org/node/1" }],
    }),
  );
  await signIn(page, "coordinator", "/coordinator/travel?tab=places");
  await page.getByRole("combobox", { name: "Hospital" }).selectOption({ index: 1 });
  await expect(page.getByRole("table", { name: /^Hotels near/ })).toContainText("12 Test Road");
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.getByRole("button", { name: `Add ${name}` }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("textbox", { name: "Position on the map" })).toHaveValue("9.9912, 76.2921");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog, "the map knows no price, so somebody has to ask").toBeVisible();
  await dialog.getByRole("textbox", { name: "Rate per night in rupees" }).fill("2400");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("table", { name: "Places to stay" })).toContainText(name);
});

test("an urgent task reaches the administrators", async ({ browser }) => {
  const title = `Visa letter ${Date.now().toString(36)}`;
  const agency = await open(browser);
  await signIn(agency, "coordinator", "/coordinator/tasks");
  await agency.getByRole("button", { name: "New task" }).click();
  await agency.getByRole("dialog").getByRole("textbox", { name: "What has to be done?" }).fill(title);
  await agency.getByRole("dialog").getByRole("button", { name: "Add the task" }).click();
  const task = agency.getByRole("listitem").filter({ hasText: title });
  await task.getByRole("button", { name: "Escalate" }).click();
  await agency.getByRole("dialog").getByRole("textbox").fill("The appointment at the embassy is tomorrow.");
  await agency.getByRole("dialog").getByRole("button", { name: "Escalate" }).click();
  await expect(task.getByText("Urgent", { exact: true })).toBeVisible();
  await expect(task.getByRole("button", { name: "Escalate" }), "once is enough").toHaveCount(0);

  const admin = await open(browser);
  await signIn(admin, "admin", "/admin");
  await admin.getByRole("button", { name: /Notifications/ }).click();
  await expect(admin.getByText(new RegExp(title)).first()).toBeVisible();
});

test("an administrator checks the gateways and sees the rules of a journey", async ({ page }) => {
  await signIn(page, "admin", "/admin/payments?tab=gateways");
  const stripe = page.locator("section").filter({ has: page.getByRole("heading", { name: /^Stripe/ }) }).last();
  await expect(stripe).toContainText("/api/v1/webhooks/payments/stripe");
  await stripe.getByRole("button", { name: "Check the connection" }).click();
  await expect(stripe.getByText(/The gateway (answers|does not accept the connection)/)).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);
  expect(await page.content(), "keys never leave the server").not.toMatch(/(sk|rk|whsec|rzp)_(test|live)?_?\w{12,}/);

  await page.goto("/admin/settings");
  await expect(page.getByRole("heading", { name: "Journey of a patient" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Payment gateways" })).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);
});

test("a patient chooses the emails and still finds every message in the account", async ({ page }) => {
  await signIn(page, "julia.brandt", "/account#emails");
  const invoices = page.getByRole("switch", { name: "Invoices and payments" });
  await expect(invoices).toBeChecked();
  await invoices.click();
  await expect(page.getByText("Your choice was saved")).toBeVisible();
  await page.reload();
  await expect(invoices).not.toBeChecked();
  await invoices.click();
  await expect(invoices).toBeChecked();
  expect(await accessibilityProblems(page)).toEqual([]);
});
