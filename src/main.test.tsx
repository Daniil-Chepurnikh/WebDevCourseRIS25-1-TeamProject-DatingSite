import { waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  document.body.innerHTML = "";
  vi.resetModules();
});

describe("main entry point", () => {
  it("renders the app into #root when the element exists", async () => {
    document.body.innerHTML = '<div id="root"></div>';
    vi.resetModules();

    await import("./main");

    const root = document.getElementById("root");
    await waitFor(() => {
      expect(root?.textContent).toContain("Люди, с которыми");
    });
  });

  it("throws when #root is missing", async () => {
    document.body.innerHTML = "";
    vi.resetModules();

    await expect(import("./main")).rejects.toThrow("Root element #root not found");
  });
});
