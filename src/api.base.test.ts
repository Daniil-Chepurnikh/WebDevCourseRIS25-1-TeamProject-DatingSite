import { afterEach, describe, expect, it, vi } from "vitest";
import { ok, stubFetch } from "./test/helpers";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("API base URL resolution", () => {
  it.each([
    ["https://api.example.com", "https://api.example.com/api/me"],
    ["https://api.example.com/", "https://api.example.com/api/me"],
    ["https://api.example.com/api", "https://api.example.com/api/me"],
    ["https://api.example.com/api///", "https://api.example.com/api/me"],
    ["", "/api/me"],
    ["   ", "/api/me"],
  ])("resolves VITE_API_URL=%j to %s", async (envValue, expectedUrl) => {
    vi.stubEnv("VITE_API_URL", envValue);
    vi.resetModules();
    const fetchMock = stubFetch([["/me", ok({ id: 1 })]]);

    const { api } = await import("./api");
    await api("/me");

    expect(String(fetchMock.mock.calls[0][0])).toBe(expectedUrl);
  });
});
