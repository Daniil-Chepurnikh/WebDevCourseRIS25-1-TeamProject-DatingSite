import { Link } from "react-router-dom";
import { Logo } from "../components/Logo";
import { Icon } from "../components/Icon";
import { A11yToggle } from "../components/A11yToggle";
import { ThemeToggle } from "../components/ThemeToggle";
import { TextScaleToggle } from "../components/TextScaleToggle";
import type { IconName } from "../components/Icon";
import { people } from "../data";

// [title, text, icon]
const steps: Array<[string, string, IconName]> = [
  ["Расскажите о себе", "Добавьте фото, интересы и то, кого хотите встретить.", "user"],
  ["Находите своих", "Умный поиск покажет людей с похожими ценностями.", "compass"],
  ["Начните разговор", "Взаимная симпатия откроет путь к общению.", "chat"],
];

export function Landing() {
  const alisa = people[0];
  const lera = people[3];

  return (
    <>
      <header className="wrap top">
        <Logo />
        <div className="top-right">
          <nav className="top-links" aria-label="Вход и регистрация">
            <Link to="/login" className="plain">
              Войти
            </Link>
            <Link to="/register" className="btn">
              Создать профиль
            </Link>
          </nav>
          <fieldset className="top-a11y" aria-label="Доступность">
            <TextScaleToggle />
            <A11yToggle />
            <ThemeToggle />
          </fieldset>
        </div>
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
            <Link to="/register" className="btn big">
              Начать знакомиться
            </Link>
          </div>

          {/* Decorative preview of the dating card */}
          <div className="stack" aria-hidden="true">
            <div className="mini back" style={{ background: lera.color }}>
              <span>{lera.name[0]}</span>
            </div>
            <div className="mini front" style={{ background: alisa.color }}>
              <span>{alisa.name[0]}</span>
              <p>
                {alisa.name}, {alisa.age}
                <small>
                  {alisa.city} · {alisa.distance} км
                </small>
              </p>
            </div>
            <div className="float f1">
              <strong>3</strong> общих интереса: {alisa.interests.join(" · ")}
            </div>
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
