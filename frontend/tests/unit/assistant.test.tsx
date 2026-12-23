import { screen, waitFor, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { AssistantWidget } from "@/features/assistant/assistant-widget";
import { DICTIONARIES, backend, refuse, show } from "../render";

const t = DICTIONARIES.en.assistant;
const answer = { answer: "Most people stay for two to three weeks.", links: [{ label: "Knee replacement", href: "/treatments/total-knee-replacement" }], generated: false, disclaimer: "General information, not medical advice." };

it("answers questions and always shows that it is no medical advice", async () => {
  const server = backend({ "POST /ai/assistant": answer });
  const { user } = show(<AssistantWidget />);
  await user.click(screen.getByRole("button", { name: t.open }));
  const dialog = screen.getByRole("dialog", { name: t.title });
  await user.type(within(dialog).getByRole("textbox"), "How long do I stay?{Enter}");
  expect(await within(dialog).findByText(answer.answer)).toBeInTheDocument();
  expect(within(dialog).getByText(t.notice)).toBeInTheDocument();
  expect(within(dialog).getByRole("link", { name: "Knee replacement" })).toHaveAttribute("href", "/treatments/total-knee-replacement");
  expect(server.calls[0].body).toEqual({ language: "en", messages: [{ role: "USER", text: "How long do I stay?" }] });
  expect(server.calls[0].headers.Authorization, "the assistant does not know who asks").toBeUndefined();
});

it("keeps failed answers out of the conversation it sends", async () => {
  let works = false;
  const server = backend({ "POST /ai/assistant": () => (works ? answer : refuse(503, "AI_UNAVAILABLE")) });
  const { user } = show(<AssistantWidget />);
  await user.click(screen.getByRole("button", { name: t.open }));
  await user.type(screen.getByRole("textbox"), "First{Enter}");
  expect(await screen.findByText(t.failed)).toBeInTheDocument();
  works = true;
  await waitFor(() => expect(screen.getByRole("textbox")).toHaveValue(""));
  await user.type(screen.getByRole("textbox"), "Second{Enter}");
  await screen.findByText(answer.answer);
  expect(server.calls[1].body).toEqual({ language: "en", messages: [{ role: "USER", text: "First" }, { role: "USER", text: "Second" }] });
});

it("closes with Escape and gives the focus back", async () => {
  backend({});
  const { user } = show(<AssistantWidget />, { locale: "ar" });
  const button = screen.getByRole("button", { name: DICTIONARIES.ar.assistant.open });
  await user.click(button);
  expect(screen.getByRole("textbox")).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(button).toHaveFocus();
});
