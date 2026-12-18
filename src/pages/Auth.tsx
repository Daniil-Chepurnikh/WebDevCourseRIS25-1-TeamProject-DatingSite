import { useState } from "react";
import type { FormEvent, InputHTMLAttributes } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "../components/Logo";
import { Icon } from "../components/Icon";
import { Avatar } from "../components/Avatar";
import { people } from "../data";

export type AuthMode = "login" | "register";

// Age in full years from a calendar birth date, or null if the date is invalid.
function ageAt(birth: string | undefined, today = new Date()): number | null {
  if (!birth) return null;
  const date = new Date(birth);
  if (Number.isNaN(date.getTime())) return null;
  let age = today.getFullYear() - date.getFullYear();
  const monthDiff = today.getMonth() - date.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < date.getDate()))
    age--;
  return age;
}

// The spec allows signing up from 18 to 100 years old, inclusive.
function isAllowedAge(birth: string | undefined): boolean {
  const age = ageAt(birth);
  return age !== null && age >= 18 && age <= 100;
}

// Date inputs need YYYY-MM-DD in local time to avoid UTC day shifts.
function toInputDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Keep the birth-date picker inside the allowed 18-100 years range.
function birthDateBounds(today = new Date()) {
  return {
    min: toInputDate(
      new Date(today.getFullYear() - 100, today.getMonth(), today.getDate()),
    ),
    max: toInputDate(
      new Date(today.getFullYear() - 18, today.getMonth(), today.getDate()),
    ),
  };
}

// Demo rule: the domain must contain a dot (demo@example.ru is fine, demo@example is not).
function isPlausibleEmail(email: string): boolean {
  const [local, domain] = email.split("@");
  if (!local || !domain) return false;
  const labels = domain.split(".");
  return labels.length >= 2 && labels.every((label) => label.length > 0);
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
  const { min: minBirthDate, max: maxBirthDate } = birthDateBounds();

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(
      new FormData(e.currentTarget),
    ) as AuthFormData;
    const password = String(data.password ?? "");

    if (password.length < 8)
      return setError("Пароль должен быть не короче 8 символов");
    if (isRegister && !isPlausibleEmail(String(data.email ?? "")))
      return setError(
        "Проверьте адрес: он должен содержать @ и домен с точкой, например name@example.ru",
      );
    if (isRegister && !isAllowedAge(data.birth))
      return setError("Регистрация доступна с 18 до 100 лет");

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
          <p className="muted">
            Тысячи людей уже нашли тех, с кем хочется быть ближе.
          </p>
        </div>
      </aside>

      <main className="auth-main">
        <form className="auth-form" onSubmit={handleSubmit}>
          <Link to="/" className="back">
            <Icon name="back" size={16} /> На главную
          </Link>
          <h1>{isRegister ? "Создайте профиль" : "С возвращением"}</h1>
          <p className="muted">
            {isRegister
              ? "Пара минут — и можно начинать знакомиться"
              : "Войдите, чтобы продолжить общение"}
          </p>

          {isRegister && (
            <Field
              label="Имя"
              name="name"
              type="text"
              placeholder="Как вас зовут?"
              autoComplete="given-name"
            />
          )}
          <Field
            label="Электронная почта"
            name="email"
            type="email"
            placeholder="name@example.ru"
            autoComplete="email"
          />
          {isRegister && (
            <Field
              label="Телефон"
              hint="необязательно"
              name="phone"
              type="tel"
              required={false}
              placeholder="+7 999 000-00-00"
              autoComplete="tel"
            />
          )}
          {isRegister && (
            <Field
              label="Дата рождения"
              hint="18+"
              name="birth"
              type="date"
              min={minBirthDate}
              max={maxBirthDate}
            />
          )}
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
            <Link to={isRegister ? "/login" : "/register"}>
              {isRegister ? "Войти" : "Создать"}
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
}

