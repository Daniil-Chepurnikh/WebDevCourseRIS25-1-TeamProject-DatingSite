import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_PREFERENCES,
  activeModeCount,
  applyPreferences,
  nextTextScale,
  normalizePreferences,
  normalizeTextScale,
  readPreferences,
  themeColor,
  writePreferences,
} from "./preferences";
import { STORAGE_KEY } from "./preferences";

describe("a11y preferences", () => {
  beforeEach(() => {
    window.localStorage.clear();
    const root = document.documentElement;
    root.removeAttribute("data-theme");
    root.removeAttribute("data-contrast");
    root.removeAttribute("data-colorblind");
    root.removeAttribute("data-low-vision");
    root.style.removeProperty("--text-scale");
    document.head.innerHTML = "";
  });

  it("normalizes text scale to the nearest supported step and clamps bounds", () => {
    expect(normalizeTextScale(137)).toBe(130);
    expect(normalizeTextScale(199)).toBe(200);
    expect(normalizeTextScale(20)).toBe(100);
    expect(normalizeTextScale(500)).toBe(200);
    expect(normalizeTextScale("150")).toBe(100);
    expect(normalizeTextScale(Number.NaN)).toBe(100);
    expect(normalizeTextScale(null)).toBe(100);
    expect(normalizeTextScale(undefined)).toBe(100);
    expect(normalizeTextScale(Infinity)).toBe(100);
    expect(normalizeTextScale(-Infinity)).toBe(100);
    expect(normalizeTextScale({})).toBe(100);
    expect(normalizeTextScale([])).toBe(100);
  });

  it("normalizes edge cases at boundaries", () => {
    expect(normalizeTextScale(100)).toBe(100);
    expect(normalizeTextScale(105)).toBe(100);
    expect(normalizeTextScale(115)).toBe(110);
    expect(normalizeTextScale(125)).toBe(120);
    expect(normalizeTextScale(140)).toBe(130);
    expect(normalizeTextScale(142.5)).toBe(150);
    expect(normalizeTextScale(162.5)).toBe(150);
    expect(normalizeTextScale(187.5)).toBe(175);
    expect(normalizeTextScale(200)).toBe(200);
  });

  it("steps through the scale and stops at the limits", () => {
    expect(nextTextScale(100, 1)).toBe(110);
    expect(nextTextScale(110, -1)).toBe(100);
    expect(nextTextScale(100, -1)).toBe(100);
    expect(nextTextScale(200, 1)).toBe(200);
    expect(nextTextScale(190, 1)).toBe(200);
  });

  it("sanitizes stored payloads instead of trusting localStorage", () => {
    expect(normalizePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(
      normalizePreferences({
        theme: "neon",
        contrast: "yes",
        colorblind: false,
        lowVision: true,
        textScale: 999,
      }),
    ).toEqual({
      theme: "light",
      contrast: false,
      colorblind: false,
      lowVision: true,
      textScale: 200,
    });
  });

  it("round-trips preferences and falls back on corrupt storage", () => {
    const preferences = {
      theme: "dark" as const,
      contrast: true,
      colorblind: true,
      lowVision: true,
      textScale: 150,
    };
    writePreferences(preferences);
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}")).toEqual(preferences);
    expect(readPreferences()).toEqual(preferences);

    window.localStorage.setItem(STORAGE_KEY, "{broken");
    expect(readPreferences().contrast).toBe(false);
    expect(readPreferences().textScale).toBe(100);
  });

  it("applies preferences to the root element and theme-color meta", () => {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.append(meta);

    applyPreferences({
      theme: "dark",
      contrast: true,
      colorblind: true,
      lowVision: true,
      textScale: 175,
    });

    const root = document.documentElement;
    expect(root.dataset.theme).toBe("dark");
    expect(root.dataset.contrast).toBe("high");
    expect(root.dataset.colorblind).toBe("true");
    expect(root.dataset.lowVision).toBe("true");
    expect(root.style.getPropertyValue("--text-scale")).toBe("1.75");
    expect(meta.content).toBe("#000000");
  });

  it("computes theme colors for all display combinations", () => {
    expect(themeColor({ ...DEFAULT_PREFERENCES })).toBe("#fdf8f9");
    expect(themeColor({ ...DEFAULT_PREFERENCES, contrast: true })).toBe("#ffffff");
    expect(themeColor({ ...DEFAULT_PREFERENCES, theme: "dark" })).toBe("#171215");
    expect(themeColor({ ...DEFAULT_PREFERENCES, theme: "dark", colorblind: true })).toBe("#10161c");
    expect(themeColor({ ...DEFAULT_PREFERENCES, theme: "dark", contrast: true })).toBe("#000000");
  });

  it("counts active accessibility modes and ignores the theme", () => {
    expect(activeModeCount({ ...DEFAULT_PREFERENCES })).toBe(0);
    expect(
      activeModeCount({
        ...DEFAULT_PREFERENCES,
        lowVision: true,
        textScale: 130,
      }),
    ).toBe(1);
    expect(
      activeModeCount({
        ...DEFAULT_PREFERENCES,
        theme: "dark",
        contrast: true,
        colorblind: true,
        lowVision: true,
      }),
    ).toBe(3);
  });

  it("uses the system dark preference when nothing is stored", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    expect(readPreferences().theme).toBe("dark");
  });
});
