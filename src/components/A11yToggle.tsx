import { useState } from "react";
import { Icon } from "./Icon";
import type { A11ySettings } from "../lib/a11y";
import { applyA11ySettings, loadA11ySettings, saveA11ySettings } from "../lib/a11y";

/**
 * Заметная кнопка переключения высокого контраста.
 * Видна с любой страницы приложения (Layout) и дублируется во вкладке «Доступность» настроек.
 * Состояние сохраняется в localStorage и применяется через <html data-contrast="high">.
 */
export function A11yToggle() {
  const [settings, setSettings] = useState<A11ySettings>(loadA11ySettings());

  function toggle() {
    const next: A11ySettings = { ...settings, highContrast: !settings.highContrast };
    setSettings(next);
    saveA11ySettings(next);
    applyA11ySettings(next);
  }

  return (
    <button
      type="button"
      className="btn btn-big a11y-toggle"
      aria-pressed={settings.highContrast}
      aria-label={
        settings.highContrast ? "Выключить высокий контраст" : "Включить высокий контраст"
      }
      onClick={toggle}
    >
      <Icon name="shield" size={18} />
      <span className="a11y-toggle-label">
        {settings.highContrast ? "Контраст: вкл" : "Контраст: выкл"}
      </span>
    </button>
  );
}
