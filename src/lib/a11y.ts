export const TEXT_SCALES = [100, 115, 130, 150] as const;
export type TextScale = (typeof TEXT_SCALES)[number];

export type Theme = "light" | "dark" | "system";

export interface A11ySettings {
  highContrast: boolean;
  textScale: TextScale;
  theme: Theme;
}

const STORAGE_KEY = "blizko.a11y";
const SCALE_FACTOR: Record<TextScale, number> = {
  100: 1,
  115: 1.15,
  130: 1.3,
  150: 1.5,
};

const DEFAULT_SETTINGS: A11ySettings = {
  highContrast: false,
  textScale: 100,
  theme: "system",
};

function isTextScale(value: unknown): value is TextScale {
  return typeof value === "number" && (TEXT_SCALES as readonly number[]).includes(value);
}

function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && ["light", "dark", "system"].includes(value);
}

export function loadA11ySettings(): A11ySettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<A11ySettings>;
    return {
      highContrast: Boolean(parsed.highContrast),
      textScale: isTextScale(parsed.textScale) ? parsed.textScale : DEFAULT_SETTINGS.textScale,
      theme: isTheme(parsed.theme) ? parsed.theme : DEFAULT_SETTINGS.theme,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveA11ySettings(settings: A11ySettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage may be unavailable (private mode/quota); the setting still applies for this session.
  }
}

function resolveThemeColorScheme(theme: Theme): "light" | "dark" {
  if (theme === "light") return "light";
  if (theme === "dark") return "dark";
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

export function applyA11ySettings(settings: A11ySettings): void {
  const root = document.documentElement;
  if (settings.highContrast) root.setAttribute("data-contrast", "high");
  else root.removeAttribute("data-contrast");
  root.style.setProperty("--font-scale", String(SCALE_FACTOR[settings.textScale]));
  root.setAttribute("data-theme", resolveThemeColorScheme(settings.theme));
}

/** Persists, applies and notifies all mounted a11y controls in the same document. */
export function setA11ySettings(settings: A11ySettings): void {
  saveA11ySettings(settings);
  applyA11ySettings(settings);
  window.dispatchEvent(new Event("a11y:change"));
}

export function readTextScaleLabel(scale: TextScale): string {
  return `${scale}%`;
}

export function readThemeLabel(theme: Theme): string {
  switch (theme) {
    case "light":
      return "Светлая";
    case "dark":
      return "Тёмная";
    case "system":
      return "По системе";
    default:
      return theme;
  }
}
