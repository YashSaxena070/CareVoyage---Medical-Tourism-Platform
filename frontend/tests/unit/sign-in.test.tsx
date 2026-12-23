import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SignIn } from "@/features/auth/sign-in";
import type { Locale } from "@/i18n/config";
import { DICTIONARIES, account, backend, refuse, router, show } from "../render";

const session = { status: "AUTHENTICATED", accessToken: "t", expiresInSeconds: 600, account: account(), challengeToken: null };

async function enter(next?: string, locale: Locale = "en") {
  const { user } = show(<SignIn next={next} />, { locale });
  const t = DICTIONARIES[locale].auth.signIn;
  await user.type(screen.getByLabelText(t.email), "ana@example.com");
  await user.type(screen.getByLabelText(t.password), "correct-horse-7");
  await user.click(screen.getByRole("button", { name: t.submit }));
  return user;
}

describe("signing in", () => {
  it("opens the page somebody came for", async () => {
    const server = backend({ "POST /auth/login": session });
    await enter("/patient/quotations");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/patient/quotations"));
    expect(server.calls[0].body).toEqual({ email: "ana@example.com", password: "correct-horse-7" });
  });

  it("ignores a link to another website", async () => {
    backend({ "POST /auth/login": session });
    await enter("//evil.example/patient");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/patient"));
  });

  it("asks for the second step before it opens anything", async () => {
    const t = DICTIONARIES.en.auth.mfa;
    const server = backend({
      "POST /auth/login": { status: "MFA_REQUIRED", accessToken: null, expiresInSeconds: null, account: null, challengeToken: "challenge-1" },
      "POST /auth/mfa/verify": (c: { body: { code: string } }) => (c.body.code === "123456" ? { ...session, account: account("SUPER_ADMIN") } : refuse(401, "INVALID_CODE", "The code is not correct.")),
    });
    const user = await enter();
    const code = await screen.findByLabelText(t.code);
    expect(router.replace).not.toHaveBeenCalled();
    await user.type(code, "000000");
    await user.click(screen.getByRole("button", { name: t.submit }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The code is not correct.");
    await user.clear(code);
    await user.type(code, "123456");
    await user.click(screen.getByRole("button", { name: t.submit }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/admin"));
    expect(server.to("POST /auth/mfa/verify").at(-1)?.body).toEqual({ mfaToken: "challenge-1", code: "123456" });
  });

  it("sends a new code to somebody who has not confirmed the address yet", async () => {
    const server = backend({ "POST /auth/login": refuse(403, "EMAIL_NOT_VERIFIED"), "POST /auth/resend-code": null });
    await enter();
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/verify-email"));
    expect(server.to("POST /auth/resend-code")[0].body).toEqual({ email: "ana@example.com" });
  });

  it("explains a refusal in the language of the page", async () => {
    backend({ "POST /auth/login": refuse(401, "INVALID_CREDENTIALS", "The email or password is not correct.") });
    await enter(undefined, "de");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(DICTIONARIES.de.common.errors.codes.INVALID_CREDENTIALS);
    expect(alert).not.toHaveTextContent("The email or password");
  });

  it("resumes a session that still exists", async () => {
    document.cookie = "cv_csrf=csrf-1; path=/";
    backend({ "POST /auth/refresh": session });
    show(<SignIn next="/patient/travel" />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/patient/travel"));
  });
});
