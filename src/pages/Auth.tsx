import { useState } from "react";
import type { FormEvent, InputHTMLAttributes } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "../components/Logo";
import { Icon } from "../components/Icon";
import { Avatar } from "../components/Avatar";
import { people } from "../data";

export type AuthMode = "login" | "register";

function isAdult(birth: string | undefined): boolean {
  if (!birth) return false;
  const limit = new Date();
  limit.setFullYear(limit.getFullYear() - 18);
  return new Date(birth).getTime() <= limit.getTime();
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
}

function Field({ label, hint, ...inputProps }: FieldProps) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <input required {...inputProps} />
    </label>
  );
}

interface AuthFormData {
  name?: string;
  email?: string;
  phone?: string;
  birth?: string;
  password?: string;
}

interface AuthProps {
  mode: AuthMode;
}

export function Auth({ mode }: AuthProps) {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const [error, setError] = useState("");

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as AuthFormData;
    const password = String(data.password ?? "");

    if (password.length < 8) return setError("Пароль должен быть не короче 8 символов");
    if (isRegister && !isAdult(data.birth)) return setError("Регистрация доступна только с 18 лет");

    navigate("/app"); // TODO: replace with a real request to the server
  }

  return (
    <div className="auth">
      <aside className="auth-side">
        <Logo />
        <div>
          <div className="faces">
            {[people[1], people[2], people[3]].map((p) => (
              <Avatar key={p.id} person={p} size={52} />
            ))}
          </div>
          <p className="auth-title">Найди того, с кем будешь собой.</p>
          <p className="muted">Тысячи людей уже нашли тех, с кем хочется быть ближе.</p>
        </div>
      </aside>

      <main className="auth-main">
        <form className="auth-form" onSubmit={handleSubmit}>
          <Link to="/" className="back">
            <Icon name="back" size={16} /> На главную
          </Link>
          <h1>{isRegister ? "Создайте профиль" : "С возвращением"}</h1>
          <p className="muted">{isRegister ? "Пара минут — и можно начинать знакомиться" : "Войдите, чтобы продолжить общение"}</p>

          {isRegister && <Field label="Имя" name="name" placeholder="Как вас зовут?" autoComplete="given-name" />}
          <Field label="Электронная почта" name="email" type="email" placeholder="name@example.ru" autoComplete="email" />
          {isRegister && <Field label="Телефон" name="phone" type="tel" placeholder="+7 999 000-00-00" autoComplete="tel" />}
          {isRegister && <Field label="Дата рождения" hint="18+" name="birth" type="date" />}
          <Field
            label="Пароль"
            name="password"
            type="password"
            placeholder="Не менее 8 символов"
            autoComplete={isRegister ? "new-password" : "current-password"}
          />

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn big" type="submit">
            {isRegister ? "Создать профиль" : "Войти"}
          </button>

          <p className="muted center">
            {isRegister ? "Уже есть профиль? " : "Ещё нет профиля? "}
            <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Войти" : "Создать"}</Link>
          </p>
        </form>
      </main>
    </div>
  );
}

