import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import type { A11ySettings } from "../lib/a11y";
import { loadA11ySettings, setA11ySettings } from "../lib/a11y";

/**
 * Переключатель светлая ↔ тёмная тема в шапке приложения (Layout) и во вкладке «Доступность».
 * Работает циклически: светлая → тёмная → светлая. Состояние сохраняется в localStorage
 * и применяется через <html data-theme="light|dark">; синхронизируется событием `a11y:change`.
 */
export function ThemeToggle() {
  const [settings, setSettings] = useState<A11ySettings>(loadA11ySettings());

  useEffect(() => {
    function sync() {
      setSettings(loadA11ySettings());
    }
    window.addEventListener("a11y:change", sync);
    return () => window.removeEventListener("a11y:change", sync);
  }, []);

  function cycle() {
    const next: A11ySettings = {
      ...settings,
      theme: settings.theme === "dark" ? "light" : "dark",
    };
    setSettings(next);
    setA11ySettings(next);
  }

  const isDark = settings.theme === "dark";

  return (
    <button
      type="button"
      className="btn btn-big theme-toggle"
      aria-label={isDark ? "Включить светлую тему" : "Включить тёмную тему"}
      title={isDark ? "Включить светлую тему" : "Включить тёмную тему"}
      onClick={cycle}
    >
      <Icon name={isDark ? "sun" : "moon"} size={18} />
      <span className="theme-toggle-label">{isDark ? "Светлая" : "Тёмная"}</span>
    </button>
  );
}
