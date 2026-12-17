import { useState } from "react";
import { useNavigate } from "react-router-dom";

type SettingsKey = "online" | "distance" | "search" | "matches" | "messages";

interface SettingGroup {
  id: string;
  title: string;
  hint: string;
  items: Array<[SettingsKey, string, string]>;
}

// [key, label, hint]
const groups: SettingGroup[] = [
  {
    id: "privacy",
    title: "Приватность",
    hint: "Выберите, что видят другие пользователи",
    items: [
      ["online", "Показывать мой онлайн-статус", "Можно изменить в любое время"],
      ["distance", "Показывать расстояние до меня", "Можно изменить в любое время"],
      ["search", "Показывать профиль в поиске", "Вашу анкету смогут находить новые люди"],
    ],
  },
  {
    id: "notify",
    title: "Уведомления",
    hint: "Только то, что действительно важно",
    items: [
      ["matches", "Новые симпатии и совпадения", "Push-уведомления и почта"],
      ["messages", "Новые сообщения", "Push-уведомления и почта"],
    ],
  },
];

export default function Settings() {
  const navigate = useNavigate();
  const [values, setValues] = useState<Record<SettingsKey, boolean>>({
    online: true,
    distance: true,
    search: false,
    matches: true,
    messages: false,
  });
  const [saved, setSaved] = useState(false);

  function toggle(key: SettingsKey) {
    setValues({ ...values, [key]: !values[key] });
    setSaved(false);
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
        </nav>

        <div>
          {groups.map((g) => (
            <section key={g.id} id={g.id} className="panel" aria-labelledby={`${g.id}-title`}>
              <h2 id={`${g.id}-title`} className="h-small">
                {g.title}
              </h2>
              <p className="muted small">{g.hint}</p>
              {g.items.map(([key, label, hint]) => (
                <label key={key} className="row">
                  <span>
                    <strong>{label}</strong>
                    <span className="small muted block">{hint}</span>
                  </span>
                  <input type="checkbox" role="switch" checked={values[key]} onChange={() => toggle(key)} />
                </label>
              ))}
            </section>
          ))}

          <div className="save-row">
            <button type="button" className="btn" onClick={() => setSaved(true)}>
              Сохранить изменения
            </button>
            <button type="button" className="link" onClick={() => navigate("/login")}>
              Выйти из аккаунта
            </button>
            <span role="status" className="small">
              {saved ? "Изменения сохранены" : ""}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
