import { describe, expect, it, beforeEach, vi } from "vitest";
import { loadA11ySettings, readThemeLabel, setA11ySettings } from "./a11y";

const STORAGE_KEY = "blizko.a11y";

describe("a11y theme", () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    // jsdom in this setup has no localStorage; provide a small in-memory implementation.
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        clear: () => store.clear(),
        getItem: (key: string) => store.get(key) ?? null,
        removeItem: (key: string) => void store.delete(key),
        setItem: (key: string, value: string) => void store.set(key, value),
      },
    });
  });

  it("defaults to the system theme when nothing is stored", () => {
    expect(loadA11ySettings()).toMatchObject({
      theme: "system",
      highContrast: false,
      textScale: 100,
    });
  });

  it("persists and loads an explicit theme", () => {
    setA11ySettings({ highContrast: false, textScale: 100, theme: "dark" });
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('"theme":"dark"');
    expect(loadA11ySettings()).toMatchObject({ theme: "dark" });
  });

  it("ignores unknown theme values", () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: "sepia" }));
    expect(loadA11ySettings().theme).toBe("system");
  });

  it("applies the theme to <html>", () => {
    setA11ySettings({ highContrast: false, textScale: 100, theme: "dark" });
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it("falls back to the OS dark preference for the system theme", () => {
    const matchMedia = vi.fn().mockReturnValue({ matches: true });
    vi.stubGlobal("matchMedia", matchMedia);
    setA11ySettings({ highContrast: false, textScale: 100, theme: "system" });
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    vi.unstubAllGlobals();
  });

  it("labels themes", () => {
    expect(readThemeLabel("light")).toBe("Светлая");
    expect(readThemeLabel("dark")).toBe("Тёмная");
    expect(readThemeLabel("system")).toBe("По системе");
  });
});
