import { beforeEach, describe, expect, it, vi } from "vitest";
import { activeAccount, api, ApiError, endSession, onSessionLost, publicApi, restoreSession, startSession } from "@/lib/api";
import { account, backend, refuse, reply } from "../render";

const session = (token: string, expiresInSeconds = 600) => ({ status: "AUTHENTICATED" as const, accessToken: token, expiresInSeconds, account: account(), challengeToken: null });

beforeEach(() => {
  document.cookie = "cv_csrf=csrf-1; path=/";
});

describe("requests of a signed-in person", () => {
  it("carry the token, which is never stored in the browser", async () => {
    const server = backend({ "GET /patient/dashboard": { ok: true } });
    startSession(session("secret-token"));
    await api.get("/patient/dashboard", { params: { page: 2, q: "", filter: undefined } });
    expect(server.calls[0].headers.Authorization).toBe("Bearer secret-token");
    expect(server.calls[0].query.toString()).toBe("page=2");
    expect(JSON.stringify({ ...localStorage, ...sessionStorage }) + document.cookie).not.toContain("secret-token");
  });

  it("renew the session once when several of them fail together", async () => {
    const server = backend({
      "GET /a": (c: { headers: Record<string, string> }) => (c.headers.Authorization === "Bearer new" ? { from: "a" } : refuse(401, "NOT_AUTHENTICATED")),
      "GET /b": (c: { headers: Record<string, string> }) => (c.headers.Authorization === "Bearer new" ? { from: "b" } : refuse(401, "NOT_AUTHENTICATED")),
      "POST /auth/refresh": session("new"),
    });
    startSession(session("old"));
    await expect(Promise.all([api.get("/a"), api.get("/b")])).resolves.toEqual([{ from: "a" }, { from: "b" }]);
    expect(server.to("POST /auth/refresh")).toHaveLength(1);
    expect(server.to("POST /auth/refresh")[0].headers["X-CSRF-Token"]).toBe("csrf-1");
  });

  it("get a new token shortly before the old one ends", async () => {
    const server = backend({ "GET /a": { ok: true }, "POST /auth/refresh": session("fresh") });
    startSession(session("almost-over", 5));
    await api.get("/a");
    expect(server.to("GET /a")).toHaveLength(1);
    expect(server.to("GET /a")[0].headers.Authorization).toBe("Bearer fresh");
  });

  it("report a session that has ended", async () => {
    backend({ "GET /a": refuse(401, "NOT_AUTHENTICATED"), "POST /auth/refresh": refuse(401, "SESSION_REVOKED") });
    const lost = vi.fn();
    const stop = onSessionLost(lost);
    startSession(session("old"));
    await expect(api.get("/a")).rejects.toMatchObject({ status: 401 });
    expect(lost).toHaveBeenCalledOnce();
    expect(activeAccount()).toBeNull();
    stop();
  });

  it("keep the session when only the server has a problem", async () => {
    backend({ "POST /auth/refresh": reply(503, "maintenance") });
    startSession(session("still-good"));
    await expect(restoreSession()).rejects.toBeInstanceOf(ApiError);
    expect(activeAccount()?.fullName).toBe("Ana Test");
    endSession();
    expect(activeAccount()).toBeNull();
  });
});

describe("errors", () => {
  it("bring the messages for single fields", async () => {
    backend({ "POST /public/leads": refuse(400, "VALIDATION_FAILED", "Check the highlighted fields.", { email: "must be an email address" }) });
    await expect(publicApi.post("/public/leads", {})).rejects.toMatchObject({ code: "VALIDATION_FAILED", fieldErrors: { email: "must be an email address" } });
  });

  it("stay readable when the answer is no JSON or there is none", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>Bad gateway</html>", { status: 502 })));
    await expect(publicApi.get("/public/faqs")).rejects.toMatchObject({ status: 502, message: expect.stringContaining("on our side") });
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    await expect(publicApi.get("/public/faqs")).rejects.toMatchObject({ status: 0, code: "NETWORK" });
  });
});
