import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, apiMessage, patch, post } from "../api";
import type { Me } from "../api";
import {
  TEXT_SCALES,
  type A11ySettings,
  type TextScale,
  readTextScaleLabel,
  applyA11ySettings,
  loadA11ySettings,
  saveA11ySettings,
} from "../lib/a11y";

type SettingsKey = "online" | "distance" | "search" | "matches" | "messages" | "cupid";

interface SettingGroup {
  id: string;
  title: string;
  hint: string;
  items: Array<[SettingsKey, string, string, boolean?]>;
}

const groups: SettingGroup[] = [
  {
    id: "privacy",
    title: "Приватность",
    hint: "Выберите, что видят другие пользователи",
    items: [
      [
        "online",
        "Показывать мой онлайн-статус",
        "Пока доступно только для других пользователей",
        true,
      ],
      ["distance", "Показывать расстояние до меня", "Пока недоступно", true],
      ["search", "Показывать профиль в поиске", "Вашу анкету смогут находить новые люди"],
      [
        "cupid",
        "Принимать Стрелы Купидона",
        "Другие смогут отправить вам короткое сообщение без лайка",
      ],
    ],
  },
  {
    id: "notify",
    title: "Уведомления",
    hint: "Только то, что действительно важно",
    items: [
      ["matches", "Новые симпатии и совпадения", "Пока недоступно", true],
      ["messages", "Новые сообщения", "Пока недоступно", true],
    ],
  },
];

export function Settings() {
  const navigate = useNavigate();
  const [values, setValues] = useState<Record<SettingsKey, boolean>>({
    online: true,
    distance: true,
    search: true,
    cupid: true,
    matches: true,
    messages: true,
  });
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  // Настройки доступности хранятся на клиенте и применяются сразу (без сервера).
  const [a11y, setA11y] = useState<A11ySettings>(loadA11ySettings());
  const [a11yStatus, setA11yStatus] = useState("");

  useEffect(() => {
    let active = true;
    api<Me>("/me")
      .then((me) => {
        if (active)
          setValues((current) => ({
            ...current,
            search: !me.is_hidden,
            cupid: me.accept_cupid_arrows,
          }));
      })
      .catch((error: unknown) => {
        if (active) setStatus(apiMessage(error));
      });
    return () => {
      active = false;
    };
  }, []);

  function toggleHighContrast() {
    const next: A11ySettings = { ...a11y, highContrast: !a11y.highContrast };
    setA11y(next);
    saveA11ySettings(next);
    applyA11ySettings(next);
    setA11yStatus(`Высокий контраст ${next.highContrast ? "включён" : "выключен"}`);
    clearA11yStatus();
  }

  function setTextScale(scale: TextScale) {
    if (scale === a11y.textScale) return;
    const next: A11ySettings = { ...a11y, textScale: scale };
    setA11y(next);
    saveA11ySettings(next);
    applyA11ySettings(next);
    setA11yStatus(`Размер текста: ${readTextScaleLabel(scale)}`);
    clearA11yStatus();
  }

  function clearA11yStatus() {
    setTimeout(() => setA11yStatus(""), 2500);
  }

  async function save() {
    setBusy(true);
    setStatus("");
    try {
      await patch("/me", {
        is_hidden: !values.search,
        accept_cupid_arrows: values.cupid,
      });
      setStatus("Изменения сохранены");
    } catch (error) {
      setStatus(apiMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    try {
      await post("/auth/logout");
    } finally {
      navigate("/login", { replace: true });
    }
  }

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Настройки</h1>
          <p className="muted">Управляйте аккаунтом и приватностью</p>
        </div>
      </header>

      <div className="settings-layout">
        <nav className="tabs" aria-label="Разделы настроек">
          {groups.map((g) => (
            <a key={g.id} href={`#${g.id}`}>
              {g.title}
            </a>
          ))}
          <a href="#accessibility">Доступность</a>
        </nav>

        <div>
          {groups.map((g) => (
            <section key={g.id} id={g.id} className="panel" aria-labelledby={`${g.id}-title`}>
              <h2 id={`${g.id}-title`} className="h-small">
                {g.title}
              </h2>
              <p className="muted small">{g.hint}</p>
              {g.items.map(([key, label, hint, disabled]) => (
                <label key={key} className="row">
                  <span>
                    <strong>{label}</strong>
                    <span className="small muted block">{hint}</span>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={values[key]}
                    aria-checked={values[key]}
                    disabled={disabled ?? false}
                    onChange={() => setValues((current) => ({ ...current, [key]: !current[key] }))}
                  />
                </label>
              ))}
            </section>
          ))}

          <section id="accessibility" className="panel" aria-labelledby="accessibility-title">
            <h2 id="accessibility-title" className="h-small">
              Доступность
            </h2>
            <p className="muted small">Подстройте сайт под себя. Изменения применяются сразу.</p>
            <label className="row">
              <span>
                <strong>Высокий контраст</strong>
                <span className="small muted block">
                  Темнее текст и ярче границы — контент проще различать.
                </span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={a11y.highContrast}
                aria-checked={a11y.highContrast}
                onChange={toggleHighContrast}
              />
            </label>
            <div className="row">
              <span>
                <strong>Размер текста</strong>
                <span className="small muted block">
                  Увеличивает все шрифты сайта без потери разметки.
                </span>
              </span>
              <fieldset className="segmented" aria-label="Размер текста">
                {TEXT_SCALES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={a11y.textScale === s}
                    onClick={() => setTextScale(s)}
                  >
                    {readTextScaleLabel(s)}
                  </button>
                ))}
              </fieldset>
            </div>
            {a11yStatus && (
              <p role="status" className="muted small">
                {a11yStatus}
              </p>
            )}
          </section>

          <div className="save-row">
            <button type="button" className="btn" onClick={() => void save()} disabled={busy}>
              Сохранить изменения
            </button>
            <button type="button" className="link" onClick={() => void logout()}>
              Выйти из аккаунта
            </button>
            <span role="status" className="small">
              {status}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
