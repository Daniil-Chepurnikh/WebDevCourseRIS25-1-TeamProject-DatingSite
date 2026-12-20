import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import type { A11ySettings } from "../lib/a11y";
import { loadA11ySettings, setA11ySettings } from "../lib/a11y";

/**
 * Заметная кнопка переключения высокого контраста.
 * Видна с любой страницы приложения (Layout) и дублируется во вкладке «Доступность» настроек.
 * Состояние сохраняется в localStorage и применяется через <html data-contrast="high">.
 * Синхронизируется с другим инстансом кнопки событием `a11y:change`.
 */
export function A11yToggle() {
  const [settings, setSettings] = useState<A11ySettings>(loadA11ySettings());

  useEffect(() => {
    function sync() {
      setSettings(loadA11ySettings());
    }
    window.addEventListener("a11y:change", sync);
    return () => window.removeEventListener("a11y:change", sync);
  }, []);

  function toggle() {
    const next: A11ySettings = { ...settings, highContrast: !settings.highContrast };
    setSettings(next);
    setA11ySettings(next);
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
