export const TEXT_SCALES = [100, 115, 130, 150] as const;
export type TextScale = (typeof TEXT_SCALES)[number];

export interface A11ySettings {
  highContrast: boolean;
  textScale: TextScale;
}

const STORAGE_KEY = "blizko.a11y";
const SCALE_FACTOR: Record<TextScale, number> = {
  100: 1,
  115: 1.15,
  130: 1.3,
  150: 1.5,
};

const DEFAULT_SETTINGS: A11ySettings = { highContrast: false, textScale: 100 };

function isTextScale(value: unknown): value is TextScale {
  return typeof value === "number" && (TEXT_SCALES as readonly number[]).includes(value);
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

export function applyA11ySettings(settings: A11ySettings): void {
  const root = document.documentElement;
  if (settings.highContrast) root.setAttribute("data-contrast", "high");
  else root.removeAttribute("data-contrast");
  root.style.setProperty("--font-scale", String(SCALE_FACTOR[settings.textScale]));
}

export function readTextScaleLabel(scale: TextScale): string {
  return `${scale}%`;
}
