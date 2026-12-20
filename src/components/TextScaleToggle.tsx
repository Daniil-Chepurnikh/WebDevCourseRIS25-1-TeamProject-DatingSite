import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import type { A11ySettings } from "../lib/a11y";
import { loadA11ySettings, setA11ySettings, TEXT_SCALES } from "../lib/a11y";

function readTextScaleLabel(scale: number): string {
  return `${scale}%`;
}

/**
 * Кнопка размера текста на каждой странице приложения.
 * Циклически увеличивает шрифт: 100% → 115% → 130% → 150% → 100%.
 * Состояние сохраняется в localStorage и применяется через --font-scale на <html>.
 */
export function TextScaleToggle() {
  const [settings, setSettings] = useState<A11ySettings>(loadA11ySettings());

  useEffect(() => {
    function sync() {
      setSettings(loadA11ySettings());
    }
    window.addEventListener("a11y:change", sync);
    return () => window.removeEventListener("a11y:change", sync);
  }, []);

  const currentIndex = TEXT_SCALES.indexOf(settings.textScale);
  const nextScale = TEXT_SCALES[(currentIndex + 1) % TEXT_SCALES.length];

  function cycle() {
    const next: A11ySettings = { ...settings, textScale: nextScale };
    setSettings(next);
    setA11ySettings(next);
  }

  return (
    <button
      type="button"
      className="btn btn-big a11y-toggle text-scale-toggle"
      aria-pressed={settings.textScale > 100}
      aria-label={`Размер текста ${readTextScaleLabel(settings.textScale)}, увеличить`}
      title={`Размер текста ${readTextScaleLabel(settings.textScale)}`}
      onClick={cycle}
    >
      <Icon name="text-scale" size={18} />
      <span className="a11y-toggle-label">
        {readTextScaleLabel(settings.textScale)}
      </span>
    </button>
  );
}
