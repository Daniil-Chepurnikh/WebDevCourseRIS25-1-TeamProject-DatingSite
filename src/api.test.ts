import { describe, expect, it, vi } from "vitest";
import { ApiError, api, apiMessage, patch, post } from "./api";
import { fail, failWithoutJson, ok, stubFetch } from "./test/helpers";

describe("apiMessage", () => {
  it("returns the message of an Error", () => {
    expect(apiMessage(new Error("boom"))).toBe("boom");
  });

  it("returns the server fallback for non-Error values", () => {
    expect(apiMessage("boom")).toBe("Не удалось связаться с сервером");
    expect(apiMessage(null)).toBe("Не удалось связаться с сервером");
    expect(apiMessage(undefined)).toBe("Не удалось связаться с сервером");
  });

  it("exposes status and code on ApiError", () => {
    const error = new ApiError(409, "ALREADY_MATCHED", "already matched");
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("ApiError");
    expect(error.status).toBe(409);
    expect(error.code).toBe("ALREADY_MATCHED");
    expect(error.message).toBe("already matched");
    expect(apiMessage(error)).toBe("already matched");
  });
});

describe("api requests", () => {
  it("GETs with credentials and a JSON content type", async () => {
    const fetchMock = stubFetch([["/me", ok({ id: 1 })]]);
    await expect(api("/me")).resolves.toEqual({ id: 1 });

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(String(fetchMock.mock.calls[0][0])).toContain("/api/me");
    expect(init.credentials).toBe("include");
    expect(init.method).toBeUndefined();
    expect(init.headers).toMatchObject({ "Content-Type": "application/json" });
  });

  it("POSTs a JSON body when one is given", async () => {
    const fetchMock = stubFetch([["/likes", ok({})]]);
    await post("/likes", { to_user_id: 2, is_like: true });

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ to_user_id: 2, is_like: true });
  });

  it("POSTs without a body when none is given (logout-style calls)", async () => {
    const fetchMock = stubFetch([["/auth/logout", ok({})]]);
    await post("/auth/logout");

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(init.body).toBeUndefined();
  });

  it("PATCHes a JSON body", async () => {
    const fetchMock = stubFetch([["/me", ok({})]]);
    await patch("/me", { is_hidden: true });

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({ is_hidden: true });
  });
});

describe("api errors", () => {
  it("throws ApiError with the server code and message", async () => {
    stubFetch([["/auth/login", fail(401, "INVALID_CREDENTIALS", "bad credentials")]]);
    await expect(post("/auth/login", {})).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
      code: "INVALID_CREDENTIALS",
      message: "bad credentials",
    });
  });

  it("falls back to INTERNAL defaults when the error body has no error shape", async () => {
    stubFetch([["/me", ok({ unexpected: true }, 500)]]);
    await expect(api("/me")).rejects.toMatchObject({
      status: 500,
      code: "INTERNAL",
      message: "Не удалось выполнить запрос",
    });
  });

  it("falls back to INTERNAL defaults when the error body is not JSON", async () => {
    stubFetch([["/me", failWithoutJson(502)]]);
    await expect(api("/me")).rejects.toMatchObject({
      status: 502,
      code: "INTERNAL",
      message: "Не удалось выполнить запрос",
    });
  });

  it("propagates network failures to the caller", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(api("/me")).rejects.toThrow("Failed to fetch");
    expect(apiMessage(new TypeError("Failed to fetch"))).toBe("Failed to fetch");
  });
});
