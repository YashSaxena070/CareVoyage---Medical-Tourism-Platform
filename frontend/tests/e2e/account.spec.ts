import { expect, test, type Page } from "@playwright/test";
import { accessibilityProblems, appCode, DEMO_PASSWORD, emailedCode, enterPassword, settled } from "./support";

const FIRST = "long-enough-pass-7";
const SECOND = "another-good-pass-8";
const address = (name: string) => `${name}.${Date.now().toString(36)}@test.example`;

/** Connects an authenticator app with the key for people who cannot scan the picture. The answer is the list of recovery codes. */
async function connectApp(page: Page) {
  await expect(page.getByAltText("QR code for your authenticator app")).toBeVisible();
  const key = await page.getByText("If you cannot scan it, enter this key in the app:").locator("code").innerText();
  await page.getByLabel("Code", { exact: true }).fill(appCode(key));
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Keep your recovery codes" })).toBeVisible();
  const codes = await page.locator("ul.font-mono li").allInnerTexts();
  expect(codes.length).toBeGreaterThanOrEqual(8);
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.getByRole("button", { name: "I have saved them" }).click();
  return codes;
}

/** Signs in. Where staff need a second step, as in production (MFA_ENFORCED=true), the first sign-in connects an app. */
async function enter(page: Page, email: string, password: string, next?: string) {
  await enterPassword(page, email, password, next);
  const setup = page.getByRole("heading", { level: 1, name: "Set up two-step verification" });
  await expect(setup.or(page.getByRole("button", { name: /^Account menu for/ }))).toBeVisible();
  if (await setup.isVisible()) await connectApp(page);
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: /^Account menu for/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page.waitForURL("**/login");
}

test("a password that was sent before the page had started stays out of the address", async ({ page }) => {
  const visited: string[] = [];
  page.on("request", (r) => r.isNavigationRequest() && visited.push(`${r.method()} ${new URL(r.url()).search}`));
  let start = () => {};
  const slowNetwork = new Promise<void>((done) => (start = done));
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await slowNetwork;
    await route.continue();
  });
  await page.goto("/login", { waitUntil: "commit" });
  await page.getByLabel("Email address").fill("margaret.holloway@carevoyage.example");
  await page.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toHaveCSS("opacity", "0.6");
  start();
  await page.waitForURL("**/patient");
  expect(visited).toEqual(["GET "]);
});

test("a patient adds a second step and later forgets the password", async ({ page }) => {
  const email = address("second.step");
  let confirmation = "";
  let codes: string[] = [];

  await test.step("has an account", async () => {
    const data = {
      fullName: "Second Step", email, password: FIRST, phone: "+447700900125", countryCode: "GB", preferredLanguage: "en", timeZone: "Europe/London", dateOfBirth: "1961-04-12",
      emergencyContactName: "Thomas Test", emergencyContactPhone: "+447700900126", emergencyContactRelation: "Son", acceptTerms: true, acceptPrivacy: true, whatsappOptIn: false,
    };
    expect((await page.request.post("/api/v1/auth/register", { data })).status()).toBeLessThan(300);
    confirmation = await emailedCode(page, email);
    expect((await page.request.post("/api/v1/auth/verify-email", { data: { email, code: confirmation } })).status()).toBe(200);
  });

  await test.step("connects an authenticator app", async () => {
    await page.goto("/account");
    await settled(page);
    await page.getByRole("button", { name: "Set it up" }).click();
    codes = await connectApp(page);
    await expect(page.getByText("On. When you sign in, you also enter a code from your authenticator app.")).toBeVisible();
    await signOut(page);
  });

  await test.step("needs the second step to sign in", async () => {
    await enterPassword(page, email, FIRST, "/patient/documents");
    await expect(page.getByRole("heading", { level: 1, name: "Two-step verification" })).toBeVisible();
    expect(await accessibilityProblems(page)).toEqual([]);
    await page.getByLabel("Code", { exact: true }).fill("000000");
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: /code/i })).toBeVisible();
    await page.getByLabel("Code", { exact: true }).fill(codes[0]);
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    await page.waitForURL("**/patient/documents");
    await settled(page);
    await signOut(page);
  });

  await test.step("chooses a new password with a code from an email", async () => {
    await page.getByRole("link", { name: "Forgot your password?" }).click();
    await page.waitForURL("**/forgot-password");
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Send code" }).click();
    await page.waitForURL("**/reset-password");
    await expect(page.getByText(`If ${email} is registered, we have sent a code to it.`)).toBeVisible();
    expect(await accessibilityProblems(page)).toEqual([]);
    await page.getByLabel("6-digit code").fill(await emailedCode(page, email, confirmation));
    await page.getByLabel("New password").fill("short");
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByText("Use at least 10 characters, with a letter and a number.")).toBeVisible();
    await page.getByLabel("New password").fill(SECOND);
    await page.getByRole("button", { name: "Change password" }).click();
    await page.waitForURL("**/login");
  });

  await test.step("still needs the second step, and can switch it off", async () => {
    await enterPassword(page, email, SECOND, "/account");
    await page.getByLabel("Code", { exact: true }).fill(codes[1]);
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    await page.waitForURL("**/account");
    await page.getByRole("button", { name: "Switch off" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Current password").fill(SECOND);
    await dialog.getByLabel("Code from your app, or a recovery code").fill(codes[2]);
    await dialog.getByRole("button", { name: "Switch off" }).click();
    await expect(page.getByText("Off. A second step protects your records even if somebody learns your password.")).toBeVisible();
  });
});

test("a new colleague follows the invitation", async ({ browser }) => {
  const email = address("driver");
  const open = async () => (await browser.newContext()).newPage();

  await test.step("an administrator invites the person", async () => {
    const admin = await open();
    await enter(admin, "admin@carevoyage.example", DEMO_PASSWORD, "/admin/users/new");
    await admin.getByRole("radio", { name: /^Travel partner/ }).check();
    await admin.getByLabel("Full name").fill("Invited Colleague");
    await admin.getByLabel("Work email").fill(email);
    await admin.getByLabel("Name of the company").fill("Test Transfers");
    await admin.getByLabel("Cities").fill("Kochi");
    await admin.getByRole("button", { name: "Send the invitation" }).click();
    await expect(admin.getByText("The invitation was sent")).toBeVisible();
    await admin.context().close();
  });

  const page = await open();
  await test.step("the person chooses a password", async () => {
    await page.goto(`/reset-password#email=${encodeURIComponent(email)}`);
    await page.getByLabel("6-digit code").fill(await emailedCode(page, email));
    await page.getByLabel("New password").fill(FIRST);
    await page.getByRole("button", { name: "Change password" }).click();
    await page.waitForURL("**/login");
  });

  await test.step("and sees only the own workspace", async () => {
    await enter(page, email, FIRST);
    await page.waitForURL("**/travel-partner");
    await settled(page);
    expect((await page.request.get("/api/v1/coordinator/patients")).status()).toBe(401);
  });
});
