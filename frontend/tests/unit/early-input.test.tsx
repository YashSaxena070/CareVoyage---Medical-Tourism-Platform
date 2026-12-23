import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { useState, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { EarlyInput } from "@/components/early-input";
import { ResetPassword } from "@/features/auth/code-forms";
import { SignIn } from "@/features/auth/sign-in";
import { MessagesProvider } from "@/i18n/client";
import { EARLY_INPUT_SCRIPT } from "@/lib/early-input";
import { DICTIONARIES, account, backend, router } from "../render";

const t = DICTIONARIES.en.auth;
const enter = (label: string, value: string) => fireEvent.input(screen.getByLabelText(label), { target: { value } });

/** Shows a page as the server has drawn it. It starts only when the returned function is called. */
function drawn(content: ReactNode) {
  const page = (
    <QueryClientProvider client={new QueryClient()}>
      <MessagesProvider locale="en" messages={DICTIONARIES.en}>
        {content}
        <EarlyInput />
      </MessagesProvider>
    </QueryClientProvider>
  );
  const container = document.body.appendChild(document.createElement("div"));
  new Function(EARLY_INPUT_SCRIPT)();
  container.innerHTML = renderToString(page);
  return () => render(page, { container, hydrate: true });
}
afterEach(() => {
  window.location.hash = "";
  document.body.innerHTML = "";
});

it("sends a form that somebody sent before the page had started, exactly once", async () => {
  const server = backend({ "POST /auth/login": { status: "AUTHENTICATED", accessToken: "t", expiresInSeconds: 600, account: account(), challengeToken: null } });
  const start = drawn(<SignIn />);
  enter(t.signIn.email, "ana@example.com");
  enter(t.signIn.password, "correct-horse-7");
  const button = screen.getByRole("button", { name: t.signIn.submit });
  button.click();
  button.click();
  expect(server.calls).toEqual([]);
  expect(button.style.opacity, "the button shows that it was pressed").toBe("0.6");

  start();
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/patient"));
  expect(server.calls.map((c) => c.body)).toEqual([{ email: "ana@example.com", password: "correct-horse-7" }]);
  expect(button.style.opacity).toBe("");
  expect(window.earlyInput).toBeUndefined();
});

it("keeps the text when the address from an email joins the form", async () => {
  const server = backend({ "POST /auth/reset-password": {} });
  window.location.hash = "#email=meera%40agency.test";
  const start = drawn(<ResetPassword demo={null} />);
  enter(t.verify.code, "123456");
  enter(t.reset.password, "long-enough-pass-7");

  start();
  await waitFor(() => expect(screen.queryByLabelText(t.signIn.email)).not.toBeInTheDocument());
  expect(screen.getByLabelText(t.verify.code)).toHaveValue("123456");
  expect(server.calls).toEqual([]);
  await userEvent.click(screen.getByRole("button", { name: t.reset.submit }));
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
  expect(server.calls[0].body).toEqual({ email: "meera@agency.test", code: "123456", newPassword: "long-enough-pass-7" });
});

it("passes on a choice from a list", () => {
  const chosen = vi.fn();
  function Country() {
    const [value, setValue] = useState("GB");
    chosen(value);
    return (
      <select aria-label="Country" value={value} onChange={(e) => setValue(e.target.value)}>
        <option>GB</option>
        <option>DE</option>
      </select>
    );
  }
  const start = drawn(<Country />);
  fireEvent.change(screen.getByLabelText("Country"), { target: { value: "DE" } });
  start();
  expect(chosen).toHaveBeenLastCalledWith("DE");
  expect(screen.getByLabelText("Country")).toHaveValue("DE");
});

it("has no form that a browser would write into the address", () => {
  const files = ["app", "components", "features"].flatMap((folder) => readdirSync(folder, { recursive: true, encoding: "utf8" }).map((f) => join(folder, f))).filter((f) => f.endsWith(".tsx"));
  const forms = files.flatMap((f) => [...readFileSync(f, "utf8").matchAll(/<form\s+(\S+)/g)].map((m) => `${f} ${m[1]}`));
  expect(forms.length).toBeGreaterThan(10);
  // Only a search belongs into the address, so that people can keep it
  expect(forms.filter((f) => !/ (method="post"|role="search")$/.test(f))).toEqual([]);
});
