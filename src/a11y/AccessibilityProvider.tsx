import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  DEFAULT_PREFERENCES,
  LOW_VISION_DEFAULT_SCALE,
  STORAGE_KEY,
  applyPreferences,
  normalizeTextScale,
  readPreferences,
  writePreferences,
} from "./preferences";
import type { AccessibilityPreferences, ThemePreference } from "./preferences";

export interface AccessibilityContextValue {
  preferences: AccessibilityPreferences;
  setTheme: (theme: ThemePreference) => void;
  setContrast: (enabled: boolean) => void;
  setColorblind: (enabled: boolean) => void;
  setLowVision: (enabled: boolean) => void;
  setTextScale: (scale: number) => void;
  resetModes: () => void;
}

const noop = () => {};

const AccessibilityContext = createContext<AccessibilityContextValue>({
  preferences: DEFAULT_PREFERENCES,
  setTheme: noop,
  setContrast: noop,
  setColorblind: noop,
  setLowVision: noop,
  setTextScale: noop,
  resetModes: noop,
});

interface AccessibilityProviderProps {
  children: ReactNode;
}

export function AccessibilityProvider({ children }: AccessibilityProviderProps) {
  const [preferences, setPreferences] = useState<AccessibilityPreferences>(() => readPreferences());

  useEffect(() => {
    applyPreferences(preferences);
    writePreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) {
        setPreferences(readPreferences());
      }
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const setTheme = useCallback((theme: ThemePreference) => {
    setPreferences((current) => ({ ...current, theme }));
  }, []);

  const setContrast = useCallback((contrast: boolean) => {
    setPreferences((current) => ({ ...current, contrast }));
  }, []);

  const setColorblind = useCallback((colorblind: boolean) => {
    setPreferences((current) => ({ ...current, colorblind }));
  }, []);

  const setLowVision = useCallback((lowVision: boolean) => {
    setPreferences((current) => ({
      ...current,
      lowVision,
      textScale:
        lowVision && current.textScale < LOW_VISION_DEFAULT_SCALE
          ? LOW_VISION_DEFAULT_SCALE
          : current.textScale,
    }));
  }, []);

  const setTextScale = useCallback((textScale: number) => {
    setPreferences((current) => ({ ...current, textScale: normalizeTextScale(textScale) }));
  }, []);

  const resetModes = useCallback(() => {
    setPreferences((current) => ({
      ...current,
      contrast: false,
      colorblind: false,
      lowVision: false,
      textScale: DEFAULT_PREFERENCES.textScale,
    }));
  }, []);

  const value = useMemo<AccessibilityContextValue>(
    () => ({
      preferences,
      setTheme,
      setContrast,
      setColorblind,
      setLowVision,
      setTextScale,
      resetModes,
    }),
    [preferences, setTheme, setContrast, setColorblind, setLowVision, setTextScale, resetModes],
  );

  return <AccessibilityContext.Provider value={value}>{children}</AccessibilityContext.Provider>;
}

export function useAccessibility(): AccessibilityContextValue {
  return useContext(AccessibilityContext);
}

export { applyPreferences };
