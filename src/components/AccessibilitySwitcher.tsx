import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./Icon";
import { useAccessibility } from "../a11y/AccessibilityProvider";
import {
  MAX_TEXT_SCALE,
  MIN_TEXT_SCALE,
  activeModeCount,
  nextTextScale,
} from "../a11y/preferences";

export function AccessibilitySwitcher() {
  const {
    preferences,
    setTheme,
    setContrast,
    setColorblind,
    setLowVision,
    setTextScale,
    resetModes,
  } = useAccessibility();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const panelId = useId();
  const statusId = useId();

  const activeCount = activeModeCount(preferences);
  const activeSummary =
    activeCount > 0 ? `Активно режимов: ${activeCount}` : "Дополнительные режимы выключены";

  useEffect(() => {
    if (!open) return;

    panelRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node | null;
      if (target && !panelRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [open]);

  function closeAndReturnFocus() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div className={`a11y-dock${activeCount > 0 ? " is-active" : ""}`}>
      <button
        ref={triggerRef}
        type="button"
        className="a11y-trigger"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label="Режимы отображения и доступности"
        aria-describedby={statusId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="a11y-eye" aria-hidden="true">
          <svg viewBox="0 0 128 64" focusable="false">
            <title>Режимы отображения и доступности</title>
            <path
              className="a11y-eye-outline"
              d="M6 32C18 13 40 5 64 5s46 8 58 27c-12 19-34 27-58 27S18 51 6 32Z"
            />
            <path className="a11y-eye-lash" d="M24 13l-6-7M44 7l-3-6M64 5V-2M84 7l3-6M104 13l6-7" />
            <circle className="a11y-eye-iris" cx="64" cy="32" r="16" />
            <circle className="a11y-eye-pupil" cx="64" cy="32" r="7.5" />
            <circle className="a11y-eye-shine" cx="58" cy="26" r="3.2" />
          </svg>
          {activeCount > 0 && (
            <span className="a11y-eye-count" aria-hidden="true">
              {activeCount}
            </span>
          )}
        </span>
        <span className="a11y-trigger-label" aria-hidden="true">
          Режимы
        </span>
      </button>
      <span id={statusId} className="sr-only" aria-live="polite">
        {activeSummary}
      </span>

      {open && (
        <div
          ref={panelRef}
          id={panelId}
          className="a11y-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          tabIndex={-1}
        >
          <div className="a11y-panel-head">
            <div>
              <h2 id={titleId}>Режимы отображения</h2>
              <p className="small muted">Настройте контрастность и цвета под себя</p>
            </div>
            <button
              type="button"
              className="a11y-close"
              aria-label="Закрыть панель режимов"
              onClick={closeAndReturnFocus}
            >
              <Icon name="close" size={20} />
            </button>
          </div>

          <fieldset className="a11y-group">
            <legend>Тема</legend>
            <label className="a11y-option">
              <span className="a11y-option-text">
                <strong>Тёмная тема</strong>
                <span className="small muted">Мягкий тёмный фон для глаз</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={preferences.theme === "dark"}
                aria-checked={preferences.theme === "dark"}
                onChange={(event) => setTheme(event.target.checked ? "dark" : "light")}
              />
            </label>
          </fieldset>

          <fieldset className="a11y-group">
            <legend>Контрастность</legend>
            <label className="a11y-option">
              <span className="a11y-option-text">
                <strong>Высокий контраст</strong>
                <span className="small muted">Усиливает текст, границы и фокус</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={preferences.contrast}
                aria-checked={preferences.contrast}
                onChange={(event) => setContrast(event.target.checked)}
              />
            </label>
          </fieldset>

          <fieldset className="a11y-group">
            <legend>Восприятие цвета</legend>
            <label className="a11y-option">
              <span className="a11y-option-text">
                <strong>Режим для дальтоников</strong>
                <span className="small muted">Сине-оранжевая палитра и текстовые подсказки</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={preferences.colorblind}
                aria-checked={preferences.colorblind}
                onChange={(event) => setColorblind(event.target.checked)}
              />
            </label>
          </fieldset>

          <fieldset className="a11y-group">
            <legend>Зрение</legend>
            <label className="a11y-option">
              <span className="a11y-option-text">
                <strong>Режим для слабовидящих</strong>
                <span className="small muted">Крупнее элементы, спокойнее строки</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={preferences.lowVision}
                aria-checked={preferences.lowVision}
                onChange={(event) => setLowVision(event.target.checked)}
              />
            </label>
            <fieldset className="a11y-size">
              <legend className="sr-only">Размер текста</legend>
              <span className="a11y-option-text">
                <strong>Размер текста</strong>
                <span className="small muted">От 100 до 200%</span>
              </span>
              <span className="a11y-stepper">
                <button
                  type="button"
                  className="a11y-step"
                  aria-label="Уменьшить размер текста"
                  disabled={preferences.textScale <= MIN_TEXT_SCALE}
                  onClick={() => setTextScale(nextTextScale(preferences.textScale, -1))}
                >
                  A−
                </button>
                <span className="a11y-size-value" aria-live="polite">
                  {preferences.textScale}%
                </span>
                <button
                  type="button"
                  className="a11y-step"
                  aria-label="Увеличить размер текста"
                  disabled={preferences.textScale >= MAX_TEXT_SCALE}
                  onClick={() => setTextScale(nextTextScale(preferences.textScale, 1))}
                >
                  A+
                </button>
              </span>
            </fieldset>
          </fieldset>

          <button
            type="button"
            className="btn btn-light a11y-reset"
            disabled={activeCount === 0}
            onClick={resetModes}
          >
            Сбросить режимы
          </button>
        </div>
      )}
    </div>
  );
}
