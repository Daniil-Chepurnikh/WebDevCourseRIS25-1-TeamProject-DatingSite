import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AccessibilitySwitcher } from "../components/AccessibilitySwitcher";
import { useAppOutletContext } from "../components/Layout";
import { apiMessage, patch, post } from "../api";
import type { Me } from "../api";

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
  const { me, setMe } = useAppOutletContext();
  const [values, setValues] = useState<Record<SettingsKey, boolean>>(() => ({
    online: true,
    distance: true,
    search: me ? !me.is_hidden : true,
    cupid: me?.accept_cupid_arrows ?? true,
    matches: true,
    messages: true,
  }));
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!me) return;
    setValues((current) => ({
      ...current,
      search: !me.is_hidden,
      cupid: me.accept_cupid_arrows,
    }));
  }, [me]);

  function toggle(key: SettingsKey) {
    setValues((current) => ({ ...current, [key]: !current[key] }));
    setStatus("");
  }

  async function save() {
    setBusy(true);
    setStatus("");
    try {
      const updated = await patch<Me>("/me", {
        is_hidden: !values.search,
        accept_cupid_arrows: values.cupid,
      });
      setMe(updated);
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
        <div style={{ display: "flex", alignItems: "center" }}>
          <AccessibilitySwitcher />
        </div>
      </header>

      {me ? (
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
                      onChange={() => toggle(key)}
                    />
                  </label>
                ))}
              </section>
            ))}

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
      ) : (
        <p className="muted" role="status">
          Загрузка настроек…
        </p>
      )}
    </>
  );
}
