import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RegisterForm } from "@/features/auth/register-form";
import { adultSince } from "@/validations/auth";
import { DICTIONARIES, backend, refuse, reply, router, show } from "../render";

const t = DICTIONARIES.en.auth.register;
const errors = DICTIONARIES.en.common.errors;
type User = ReturnType<typeof show>["user"];
const field = (label: string) => screen.getByLabelText(label, { exact: true });
const next = (user: User) => user.click(screen.getByRole("button", { name: t.next }));

async function login(user: User, password = "correct-horse-7") {
  await user.type(field(t.email), "ana@example.com");
  await user.type(field(t.password), password);
  await next(user);
}

async function person(user: User, birth = "1961-04-12") {
  await user.type(await screen.findByLabelText(t.fullName), "Ana Test");
  await user.type(field(t.birth), birth);
  await user.type(field(t.phone), "+44 7700 900123");
  await next(user);
}

async function contact(user: User, agree = true) {
  await user.type(await screen.findByLabelText(t.contactName), "Tom Test");
  await user.type(field(t.contactPhone), "+44 7700 900124");
  await user.type(field(t.contactRelation), "Son");
  if (agree) {
    await user.click(screen.getByRole("checkbox", { name: /terms/i }));
    await user.click(screen.getByRole("checkbox", { name: /privacy/i }));
  }
  await user.click(screen.getByRole("button", { name: t.submit }));
}

describe("registration", () => {
  it("collects everything in three steps and sends it once", async () => {
    const server = backend({ "POST /auth/register": reply(202, {}) });
    const { user } = show(<RegisterForm countries={["GB", "FR", "AE"]} country="FR" />);
    await login(user);
    expect(await screen.findByLabelText(t.country)).toHaveValue("FR");
    await user.selectOptions(field(t.country), "GB");
    await person(user);
    await contact(user);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/verify-email"));
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0].body).toMatchObject({ email: "ana@example.com", fullName: "Ana Test", countryCode: "GB", preferredLanguage: "en", acceptTerms: true, acceptPrivacy: true, whatsappOptIn: false, timeZone: expect.any(String) });
    expect(router.push.mock.calls[0][0], "the address must not appear in a log").not.toContain("ana@example.com");
  });

  it("stays on a step until it is complete", async () => {
    const server = backend({});
    const { user } = show(<RegisterForm countries={["GB"]} country="GB" />);
    await login(user, "short1");
    expect(await screen.findByText(texts().passwordWeak)).toBeInTheDocument();
    expect(field(t.password)).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByLabelText(t.fullName)).not.toBeInTheDocument();
    await user.type(field(t.password), "-and-longer");
    await next(user);
    await next(user);
    expect(await screen.findAllByText(errors.required)).not.toHaveLength(0);
    expect(server.calls).toHaveLength(0);
  });

  it("is only for adults", async () => {
    backend({});
    const { user } = show(<RegisterForm countries={["GB"]} country="GB" />);
    await login(user);
    const seventeen = `${Number(adultSince().slice(0, 4)) + 1}${adultSince().slice(4)}`;
    await person(user, seventeen);
    expect(await screen.findByText(t.birthAdult)).toBeInTheDocument();
  });

  it("does not go on without the terms", async () => {
    const server = backend({});
    const { user } = show(<RegisterForm countries={["GB"]} country="GB" />);
    await login(user);
    await person(user);
    await contact(user, false);
    expect(await screen.findAllByText(errors.accept)).toHaveLength(2);
    expect(server.calls).toHaveLength(0);
  });

  it("goes back to the step with a mistake that only the server noticed", async () => {
    backend({ "POST /auth/register": refuse(400, "VALIDATION_FAILED", "Check the highlighted fields.", { phone: "This number does not exist." }) });
    const { user } = show(<RegisterForm countries={["GB"]} country="GB" />);
    await login(user);
    await person(user);
    await contact(user);
    expect(await screen.findByText("This number does not exist.")).toBeInTheDocument();
    expect(field(t.phone)).toHaveValue("+44 7700 900123");
    expect(router.push).not.toHaveBeenCalled();
  });
});

const texts = () => t;
