import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UploadForm } from "@/components/workspace/documents";
import { DICTIONARIES, account, backend, show } from "../render";

const t = DICTIONARIES.en.workspace.file;
const file = (name: string, size = 1000) => Object.defineProperty(new File(["x"], name), "size", { value: size });

/** The part of XMLHttpRequest that an upload uses. */
function transport(status: number, body: unknown) {
  const sent: { url: string; headers: Record<string, string>; form: FormData }[] = [];
  vi.stubGlobal(
    "XMLHttpRequest",
    class {
      status = status;
      responseText = JSON.stringify(body);
      upload: { onprogress?: (e: object) => void } = {};
      onload?: () => void;
      headers: Record<string, string> = {};
      url = "";
      open(_: string, url: string) {
        this.url = url;
      }
      setRequestHeader(name: string, value: string) {
        this.headers[name] = value;
      }
      send(form: FormData) {
        sent.push({ url: this.url, headers: this.headers, form });
        this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 });
        setTimeout(() => this.onload?.());
      }
    },
  );
  return sent;
}
afterEach(() => vi.unstubAllGlobals());

describe("uploading a document", () => {
  const form = (onUploaded = vi.fn()) => {
    backend({});
    const view = show(<UploadForm path="/patient/documents" types={["MEDICAL_REPORT", "LAB_REPORT"]} onUploaded={onUploaded} />, { as: account() });
    return { ...view, onUploaded };
  };
  const input = async () => (await screen.findByText(t.limits)).closest("label")!.querySelector("input")!;

  it("sends the file with its type and the token of the session", async () => {
    const sent = transport(201, { id: "d1", filename: "report.pdf" });
    const { user, onUploaded } = form();
    await user.upload(await input(), file("report.pdf"));
    await user.selectOptions(screen.getByLabelText(t.type), "LAB_REPORT");
    await user.click(screen.getByRole("button", { name: t.upload }));
    await waitFor(() => expect(onUploaded).toHaveBeenCalledWith({ id: "d1", filename: "report.pdf" }));
    expect(sent[0].url).toBe("/api/v1/patient/documents");
    expect(sent[0].headers.Authorization).toBe("Bearer token-1");
    expect(sent[0].form.get("type")).toBe("LAB_REPORT");
  });

  it("refuses files that the server would not take either", async () => {
    const sent = transport(201, {});
    const { user } = form();
    const field = await input();
    field.removeAttribute("accept");
    await user.upload(field, file("holiday.exe"));
    expect(await screen.findByRole("alert")).toHaveTextContent(t.wrongType);
    await user.upload(field, file("scan.pdf", 16 * 1024 * 1024));
    expect(await screen.findByRole("alert")).toHaveTextContent(t.tooLarge);
    expect(screen.getByRole("button", { name: t.upload })).toBeDisabled();
    expect(sent).toHaveLength(0);
  });

  it("shows why the server refused a file and keeps it for another try", async () => {
    transport(400, { status: 400, code: "MALWARE_FOUND", detail: "The security scan refused this file." });
    const { user } = form();
    await user.upload(await input(), file("report.pdf"));
    await user.click(screen.getByRole("button", { name: t.upload }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The security scan refused this file.");
    expect(screen.getByText("report.pdf")).toBeInTheDocument();
  });
});
