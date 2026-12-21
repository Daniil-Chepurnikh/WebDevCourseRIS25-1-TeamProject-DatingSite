// Пользовательские настройки отображения и доступности.
// Хранятся только в localStorage (это не персональные данные и не секреты),
// чтобы выбранные режимы сохранялись между визитами и перезагрузками.

export type ThemePreference = "light" | "dark";

export interface AccessibilityPreferences {
  theme: ThemePreference;
  /** Режим высокого контраста. */
  contrast: boolean;
  /** Палитра и подсказки для людей с дальтонизмом. */
  colorblind: boolean;
  /** Режим для слабовидящих: крупнее элементы, спокойнее типографика. */
  lowVision: boolean;
  /** Масштаб текста в процентах: 100–200. */
  textScale: number;
}

export const STORAGE_KEY = "blizko.a11y.v1";
export const TEXT_SCALE_STEPS = [100, 110, 120, 130, 150, 175, 200] as const;
export const MIN_TEXT_SCALE = 100;
export const MAX_TEXT_SCALE = 200;
export const LOW_VISION_DEFAULT_SCALE = 125;

export const DEFAULT_PREFERENCES: AccessibilityPreferences = {
  theme: "light",
  contrast: false,
  colorblind: false,
  lowVision: false,
  textScale: MIN_TEXT_SCALE,
};

function safeStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function systemTheme(): ThemePreference {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "light";
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function normalizeTextScale(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return MIN_TEXT_SCALE;
  const clamped = Math.min(MAX_TEXT_SCALE, Math.max(MIN_TEXT_SCALE, value));
  return TEXT_SCALE_STEPS.reduce((closest, step) =>
    Math.abs(step - clamped) < Math.abs(closest - clamped) ? step : closest,
  );
}

export function normalizePreferences(input: unknown): AccessibilityPreferences {
  const record =
    input && typeof input === "object" ? (input as Record<string, unknown>) : ({} as const);
  return {
    theme: record.theme === "dark" ? "dark" : "light",
    contrast: record.contrast === true,
    colorblind: record.colorblind === true,
    lowVision: record.lowVision === true,
    textScale: normalizeTextScale(record.textScale),
  };
}

export function defaultPreferences(): AccessibilityPreferences {
  return {
    ...DEFAULT_PREFERENCES,
    theme: systemTheme(),
  };
}

export function readPreferences(): AccessibilityPreferences {
  const storage = safeStorage();
  if (!storage) return defaultPreferences();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaultPreferences();
    return normalizePreferences(JSON.parse(raw) as unknown);
  } catch {
    return defaultPreferences();
  }
}

export function writePreferences(preferences: AccessibilityPreferences): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    // Хранилище может быть недоступно (приватный режим) — режимы продолжат работать до перезагрузки.
  }
}

export function applyPreferences(
  preferences: AccessibilityPreferences,
  root: HTMLElement | null = typeof document === "undefined" ? null : document.documentElement,
): void {
  if (!root) return;
  root.dataset.theme = preferences.theme;
  root.dataset.contrast = preferences.contrast ? "high" : "normal";
  root.dataset.colorblind = preferences.colorblind ? "true" : "false";
  root.dataset.lowVision = preferences.lowVision ? "true" : "false";
  root.style.setProperty("--text-scale", String(preferences.textScale / 100));

  if (typeof document !== "undefined") {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = themeColor(preferences);
  }
}

export function themeColor(preferences: AccessibilityPreferences): string {
  if (preferences.theme === "dark") {
    if (preferences.contrast) return "#000000";
    return preferences.colorblind ? "#10161c" : "#171215";
  }
  return preferences.contrast ? "#ffffff" : "#fdf8f9";
}

export function activeModeCount(preferences: AccessibilityPreferences): number {
  return [
    preferences.contrast,
    preferences.colorblind,
    preferences.lowVision || preferences.textScale > MIN_TEXT_SCALE,
  ].filter(Boolean).length;
}

export function nextTextScale(current: number, direction: 1 | -1): number {
  const normalized = normalizeTextScale(current);
  const index = TEXT_SCALE_STEPS.indexOf(normalized as (typeof TEXT_SCALE_STEPS)[number]);
  const nextIndex = Math.min(TEXT_SCALE_STEPS.length - 1, Math.max(0, index + direction));
  return TEXT_SCALE_STEPS[nextIndex];
}
