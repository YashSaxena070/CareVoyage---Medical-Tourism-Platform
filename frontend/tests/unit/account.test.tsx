import { screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Account } from "@/features/account/account";
import type { EmailChoices } from "@/types/api";
import { DICTIONARIES, account, backend, show } from "../render";

it.each(["en", "ar"] as const)("lets a patient switch off emails about one topic in %s", async (locale) => {
  let choices: EmailChoices = { topics: ["CASE", "APPOINTMENTS", "PAYMENTS"], emailOff: ["PAYMENTS"] };
  const server = backend({
    "GET /auth/sessions": [],
    "GET /notifications/email-choices": () => choices,
    "PUT /notifications/email-choices": (call: { body: unknown }) => (choices = { ...choices, ...(call.body as object) }),
  });
  const { user } = show(<Account />, { as: account(), locale });
  const { topics } = DICTIONARIES[locale].workspace.account;
  expect(await screen.findByRole("switch", { name: topics.PAYMENTS })).not.toBeChecked();
  await user.click(screen.getByRole("switch", { name: topics.CASE }));
  await expect.poll(() => server.to("PUT /notifications/email-choices").map((c) => c.body)).toEqual([{ emailOff: ["PAYMENTS", "CASE"] }]);
  await expect.poll(() => screen.getByRole("switch", { name: topics.CASE }).getAttribute("aria-checked")).toBe("false");
});
