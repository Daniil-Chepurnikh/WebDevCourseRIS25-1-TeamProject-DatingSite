import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Logo } from "../components/Logo";
import { Icon } from "../components/Icon";
import { Avatar } from "../components/Avatar";
import { AccessibilitySwitcher } from "../components/AccessibilitySwitcher";
import type { IconName } from "../components/Icon";
import { api, post } from "../api";
import type { Me } from "../api";

// [title, text, icon]
const steps: Array<[string, string, IconName]> = [
  ["Расскажите о себе", "Добавьте фото, интересы и то, кого хотите встретить.", "user"],
  ["Находите своих", "Умный поиск покажет людей с похожими ценностями.", "compass"],
  ["Начните разговор", "Взаимная симпатия откроет путь к общению.", "chat"],
];

export function Landing() {
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => {
    let active = true;
    api<Me>("/me")
      .then((user) => {
        if (active) setMe(user);
      })
      .catch(() => {
        if (active) setMe(null);
      });
    return () => {
      active = false;
    };
  }, []);

  async function logout() {
    try {
      await post("/auth/logout");
    } finally {
      setMe(null);
    }
  }

  return (
    <>
      <header className="wrap top">
        <div className="brand-stack">
          <Logo />
        </div>
        <nav className="top-links" aria-label={me ? "Профиль и выход" : "Вход и регистрация"}>
          <AccessibilitySwitcher />
          {me ? (
            <>
              <Link to="/app/profile" className="account-icon" aria-label="Мой профиль">
                <Avatar
                  person={{
                    name: me.name,
                    color: "var(--avatar-4)",
                    photo: me.photo_url ?? undefined,
                  }}
                  size={40}
                />
              </Link>
              <button type="button" className="plain" onClick={() => void logout()}>
                Выйти
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="plain">
                Войти
              </Link>
              <Link to="/register" className="btn">
                Создать профиль
              </Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="wrap hero">
          <div>
            <h1>
              Люди, с которыми <em>по пути</em>
            </h1>
            <p className="lead">
              Находите близких по духу людей, общайтесь и создавайте истории, которые хочется
              продолжать.
            </p>
            <Link to={me ? "/app" : "/register"} className="btn big">
              {me ? "Перейти к знакомствам" : "Начать знакомиться"}
            </Link>
          </div>

          {/* Декоративная иллюстрация карточки знакомства */}
          <div className="stack" aria-hidden="true">
            <div className="mini back" style={{ background: "var(--avatar-4)" }} />
            <div className="mini front" style={{ background: "var(--avatar-1)" }}>
              <span>♡</span>
              <p>
                Ваша пара
                <small>Общие интересы · рядом</small>
              </p>
            </div>
            <div className="float f1">Общие интересы и ценности</div>
            <div className="float f2">Взаимная симпатия</div>
          </div>
        </section>

        <section className="trust" aria-label="О сервисе">
          <span>Бережное пространство для знакомств</span>
          <span>
            <Icon name="shield" size={18} /> Забота о безопасности
          </span>
          <span>
            <Icon name="chat" size={18} /> Защищённый диалог с пользователем
          </span>
        </section>

        <section className="wrap">
          <h2 className="center">Три шага навстречу</h2>
          <ol className="steps">
            {steps.map(([title, text, icon], i) => (
              <li key={title}>
                <span className="step-num">0{i + 1}</span>
                <span className="step-icon">
                  <Icon name={icon} />
                </span>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </>
  );
}
