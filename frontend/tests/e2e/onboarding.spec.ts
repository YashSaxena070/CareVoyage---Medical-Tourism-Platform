import { expect, test, type Browser } from "@playwright/test";
import { emailedCode, passport, report, settled, signIn, watch } from "./support";

const open = async (browser: Browser) => (await browser.newContext()).newPage();
/** The system chooses the coordinator by language and workload, so the test asks who it is. */
const TEAM: Record<string, string> = { "Meera Thakkar": "coordinator", "Yasmin Al Nadi": "coordinator.arabic", "Rahul Fernandes": "coordinator.french" };

/** From the first visit to a hospital that accepts the case. Everybody works in a browser of their own. */
test("a new patient is verified and sends a case to a hospital", async ({ browser }) => {
  const name = `Eleanor Test ${Date.now().toString(36)}`;
  const email = `eleanor.${Date.now().toString(36)}@test.example`;
  const patient = await open(browser);
  const problems = watch(patient);

  await test.step("creates an account", async () => {
    await patient.goto("/register");
    await patient.getByLabel("Email address").fill(email);
    await patient.getByLabel("Password", { exact: true }).fill("long-enough-pass-7");
    await patient.getByRole("button", { name: "Continue" }).click();
    await patient.getByLabel("Full name, as in your passport").fill(name);
    await patient.getByLabel("Date of birth").fill("1961-04-12");
    await patient.getByLabel("Phone number with country code").fill("+44 7700 900123");
    await patient.getByLabel("Country where you live").selectOption("GB");
    await patient.getByRole("button", { name: "Continue" }).click();
    await patient.getByLabel("Name of your emergency contact").fill("Thomas Test");
    await patient.getByLabel("Phone number of your emergency contact").fill("+44 7700 900124");
    await patient.getByLabel("Relationship to you").fill("Son");
    await patient.getByLabel(/I accept the/).check();
    await patient.getByLabel(/I have read the/).check();
    await patient.getByRole("button", { name: "Create account" }).click();
  });

  await test.step("confirms the email address", async () => {
    await patient.waitForURL("**/verify-email");
    await patient.getByLabel("6-digit code").fill(await emailedCode(patient, email));
    await patient.getByRole("button", { name: "Confirm" }).click();
    await patient.waitForURL("**/patient");
    await expect(patient.getByRole("heading", { level: 1 })).toHaveText(`Hello ${name}`);
    expect(await patient.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }) + document.cookie), "no token where a script could read it").not.toMatch(/eyJ[\w-]+\./);
  });

  await test.step("sends an identity document", async () => {
    await patient.getByRole("link", { name: "Start" }).click();
    await patient.locator("input[type=file]").setInputFiles(passport);
    await patient.getByRole("button", { name: "Upload" }).click();
    await patient.getByRole("button", { name: "Send for review" }).click();
    await expect(patient.getByText("We have your documents.")).toBeVisible();
  });

  await test.step("describes the treatment and adds a report", async () => {
    await patient.goto("/patient/inquiries/new?treatment=total-knee-replacement&hospital=palmgrove-orthopaedic-kochi");
    await expect(patient.getByText("A hospital receives it after your identity is confirmed.")).toBeVisible();
    await patient.getByRole("textbox", { name: "Medical history" }).fill("Pain in the right knee for four years. No earlier operation, no allergies.");
    await patient.locator("input[type=file]").setInputFiles(report("knee-xray.pdf"));
    await patient.getByLabel("What is it?").selectOption({ label: "X-ray" });
    await patient.getByRole("button", { name: "Upload" }).click();
    await expect(patient.getByRole("checkbox", { name: /knee-xray\.pdf/ })).toBeChecked();
    await patient.getByRole("button", { name: "Send inquiry" }).click();
    await patient.waitForURL(/\/patient\/inquiries\/[0-9a-f-]{36}$/);
    await expect(patient.getByRole("heading", { level: 1 })).toHaveText("Total knee replacement");
  });
  const inquiry = patient.url().split("/").at(-1)!;

  await test.step("the agency confirms the identity", async () => {
    const reviewer = await open(browser);
    await signIn(reviewer, "coordinator", "/coordinator/verifications?status=PENDING");
    await reviewer.getByPlaceholder("Name or patient number").fill(name);
    await reviewer.getByRole("link", { name }).click();
    await reviewer.getByRole("button", { name: "Start the check" }).click();
    const opened = reviewer.waitForEvent("popup");
    await reviewer.getByRole("button", { name: "Open passport.png" }).click();
    const file = await opened;
    await expect.poll(() => file.evaluate(() => document.contentType).catch(() => ""), "the passport opens in a tab of its own").toBe("image/png");
    // S3 has the signature in the query, the folder on a developer's computer at the end of the address
    const unsigned = file.url().includes("?") ? file.url().split("?")[0] : file.url().replace(/\.[0-9a-f]{64}$/, "");
    expect(unsigned).not.toBe(file.url());
    expect((await reviewer.request.get(unsigned)).status(), "the address without its signature opens nothing").toBeGreaterThanOrEqual(400);
    await file.close();
    await reviewer.getByRole("button", { name: "Confirm the identity" }).click();
    await reviewer.getByRole("alertdialog").getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(reviewer.getByText("A coordinator is assigned to the patient.")).toBeVisible();
    await reviewer.context().close();
  });

  const coordinator = await open(browser);
  await test.step("the patient gets a personal coordinator", async () => {
    await patient.goto("/patient");
    const person = patient.getByText(new RegExp(`^(${Object.keys(TEAM).join("|")})$`));
    await expect(person).toBeVisible();
    await signIn(coordinator, TEAM[await person.innerText()], "/coordinator/patients");
    await patient.goto(`/patient/inquiries/${inquiry}`);
  });

  await test.step("the agency asks for a better version of the report and accepts that one", async () => {
    await expect(patient.getByText("Being checked")).toBeVisible();
    await coordinator.goto("/coordinator/patients");
    await coordinator.getByPlaceholder("Name, email, patient or case number").fill(name);
    await coordinator.getByRole("link", { name }).click();
    await coordinator.getByRole("link", { name: "Check the documents (1)" }).click();
    await coordinator.getByRole("button", { name: "Send back: knee-xray.pdf" }).click();
    await coordinator.getByRole("dialog").getByRole("textbox").fill("The left edge is cut off.");
    await coordinator.getByRole("dialog").getByRole("button", { name: "Send back" }).click();
    await expect(coordinator.getByText("The left edge is cut off.")).toBeVisible();

    await patient.goto("/patient/documents");
    await expect(patient.getByText("The left edge is cut off.")).toBeVisible();
    await patient.getByRole("button", { name: "Send a better version: knee-xray.pdf" }).click();
    await patient.getByRole("dialog").locator("input[type=file]").setInputFiles(report("knee-complete.pdf"));
    await patient.getByRole("dialog").getByRole("button", { name: "Upload" }).click();
    await expect(patient.getByRole("dialog")).toBeHidden();
    await coordinator.goto(`/coordinator/inquiries/${inquiry}`);
    await coordinator.getByRole("button", { name: "Accept knee-complete.pdf" }).click();
    await expect(coordinator.getByRole("button", { name: "Accept knee-complete.pdf" })).toHaveCount(0);
    await patient.goto(`/patient/inquiries/${inquiry}`);
    await expect(patient.getByText("knee-complete.pdf")).toBeVisible();
  });

  await test.step("the agency suggests a hospital", async () => {
    await coordinator.goto(`/coordinator/inquiries/${inquiry}`);
    await coordinator.getByRole("button", { name: "Suggest hospitals" }).click();
    const dialog = coordinator.getByRole("dialog");
    await expect(dialog.getByRole("checkbox", { name: /Palmgrove/ }), "the wish of the patient is chosen already").toBeChecked();
    await dialog.getByRole("button", { name: "Ask the patient for permission" }).click();
    await expect(dialog).toBeHidden();
    await expect(coordinator.getByRole("button", { name: "Forward the case" }), "nothing is shared before the patient agrees").toHaveCount(0);
  });

  await test.step("the patient decides who may see the records", async () => {
    await patient.reload();
    const hospital = patient.getByRole("checkbox", { name: /Palmgrove/ });
    await expect(hospital, "nothing is ticked in advance").not.toBeChecked();
    await patient.getByRole("button", { name: "Give permission" }).click();
    await expect(patient.getByText("Choose at least one hospital.")).toBeVisible();
    await hospital.check();
    await patient.getByRole("button", { name: "Give permission" }).click();
    await expect(patient.getByText("Your coordinator sends the case to the hospitals you have chosen.")).toBeVisible();
  });

  await test.step("the agency forwards the case", async () => {
    await coordinator.reload();
    await coordinator.getByRole("button", { name: "Forward the case" }).click();
    await expect(coordinator.getByText("Waiting for an answer")).toBeVisible();
  });

  await test.step("the hospital reads the case and names a doctor", async () => {
    const hospital = await open(browser);
    await signIn(hospital, "desk.palmgrove", "/hospital/cases?status=FORWARDED");
    await hospital.getByRole("link", { name }).click();
    await settled(hospital);
    await expect(hospital.getByText("Pain in the right knee for four years.")).toBeVisible();
    await expect(hospital.getByText("knee-complete.pdf")).toBeVisible();
    await expect(hospital.getByText("knee-xray.pdf"), "a hospital only receives accepted documents").toHaveCount(0);
    await expect(hospital.getByText("passport.png"), "identity documents stay with the agency").toHaveCount(0);
    await hospital.getByRole("button", { name: "Accept the case" }).click();
    const dialog = hospital.getByRole("dialog");
    await dialog.getByRole("combobox").selectOption({ index: 1 });
    await dialog.getByRole("button", { name: "Accept" }).click();
    await expect(dialog).toBeHidden();
    await hospital.context().close();
  });

  await test.step("the patient sees the doctor and can still withdraw", async () => {
    await patient.reload();
    await expect(patient.getByText(/Your doctor: Dr/)).toBeVisible();
    await patient.goto("/patient/privacy");
    await expect(patient.getByRole("button", { name: "Withdraw" })).toBeVisible();
  });
  expect(problems).toEqual([]);
});
