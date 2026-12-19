import { useEffect, useState } from "react";
import type { FormEvent, InputHTMLAttributes } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "../components/Logo";
import { Icon } from "../components/Icon";
import { Avatar } from "../components/Avatar";
import { people } from "../data";
import { ApiError, api, post } from "../api";
import type { Reference } from "../api";

export type AuthMode = "login" | "register";

interface BirthBounds {
  min: string;
  max: string;
}

function formatBirthDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}.${month}.${year}`;
}

function normalizeBirthDate(value: string): string | null {
  const trimmed = value.trim();
  const dotted = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(trimmed);
  if (dotted) {
    const [, day, month, year] = dotted;
    return `${year}-${month}-${day}`;
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

function isRealCalendarDate(iso: string): boolean {
  const [year, month, day] = iso.split("-").map(Number);
  if (month < 1 || month > 12 || day < 1) return false;
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function validateBirthDate(value: string | undefined, bounds: BirthBounds): string | null {
  if (!value?.trim()) return "Укажите дату рождения.";
  const iso = normalizeBirthDate(value);
  if (!iso) return "Дата рождения должна быть указана в формате дд.мм.гггг, например 15.05.1995.";
  if (!isRealCalendarDate(iso))
    return "Проверьте дату рождения: такого дня не существует. Укажите дату в формате дд.мм.гггг.";
  if (iso < bounds.min || iso > bounds.max)
    return `Дата рождения должна быть в интервале с ${formatBirthDate(bounds.min)} по ${formatBirthDate(bounds.max)} (от 18 до 100 лет).`;
  return null;
}

function toInputDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function birthDateBounds(today = new Date()): BirthBounds {
  return {
    min: toInputDate(new Date(today.getFullYear() - 100, today.getMonth(), today.getDate())),
    max: toInputDate(new Date(today.getFullYear() - 18, today.getMonth(), today.getDate())),
  };
}

function isPlausibleEmail(email: string): boolean {
  const [local, domain] = email.split("@");
  if (!local || !domain) return false;
  const labels = domain.split(".");
  return labels.length >= 2 && labels.every((label) => label.length > 0);
}

function normalizePhone(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 11 && (digits.startsWith("7") || digits.startsWith("8"))) {
    return `+7${digits.slice(1)}`;
  }
  return trimmed;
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
      <input {...inputProps} />
    </label>
  );
}

interface AuthFormData {
  name?: string;
  email?: string;
  phone?: string;
  birth?: string;
  password?: string;
  gender?: string;
  city_id?: string;
  looking_for?: string;
  about?: string;
}

interface AuthProps {
  mode: AuthMode;
}

export function Auth({ mode }: AuthProps) {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState<Reference>({ cities: [], interests: [] });
  const { min: minBirthDate, max: maxBirthDate } = birthDateBounds();

  useEffect(() => {
    if (!isRegister) return;
    let active = true;
    api<Reference>("/reference")
      .then((data) => {
        if (active) setReference(data);
      })
      .catch(() => {
        // The form still works without a city; the server will report problems on submit.
      });
    return () => {
      active = false;
    };
  }, [isRegister]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget)) as AuthFormData;
    const name = String(data.name ?? "").trim();
    const email = String(data.email ?? "").trim();
    const password = String(data.password ?? "");

    if (isRegister && !name) return setError("Укажите имя.");
    if (!email) return setError("Укажите электронную почту.");
    if (!isPlausibleEmail(email))
      return setError(
        "Проверьте адрес: он должен содержать @ и домен с точкой, например name@example.ru",
      );
    const birthError = isRegister
      ? validateBirthDate(data.birth, { min: minBirthDate, max: maxBirthDate })
      : null;
    if (birthError) return setError(birthError);
    if (password.length < 8) return setError("Пароль должен быть не короче 8 символов");

    setBusy(true);
    try {
      if (isRegister) {
        const birth = normalizeBirthDate(String(data.birth ?? ""));
        if (!birth) return setError("Проверьте дату рождения.");
        await post("/auth/register", {
          email,
          password,
          name,
          birth_date: birth,
          phone: normalizePhone(String(data.phone ?? "")),
          gender: data.gender || undefined,
          city_id: data.city_id ? Number(data.city_id) : undefined,
          looking_for: data.looking_for || undefined,
          about: data.about?.trim() || undefined,
        });
      } else {
        await post("/auth/login", { email, password });
      }
      navigate("/app");
    } catch (cause) {
      if (!isRegister) {
        setError(
          cause instanceof ApiError
            ? cause.code === "RATE_LIMITED"
              ? cause.message
              : "Неверная почта или пароль"
            : "Не удалось связаться с сервером",
        );
      } else {
        setError(cause instanceof ApiError ? cause.message : "Не удалось связаться с сервером");
      }
    } finally {
      setBusy(false);
    }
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
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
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
              required
            />
          )}
          <Field
            label="Электронная почта"
            name="email"
            type="email"
            placeholder="name@example.ru"
            autoComplete="email"
            required
          />
          {isRegister && (
            <>
              <Field
                label="Телефон"
                hint="необязательно"
                name="phone"
                type="tel"
                placeholder="+7 999 000-00-00"
                autoComplete="tel"
              />
              <Field
                label="Дата рождения"
                hint="18+"
                name="birth"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="дд.мм.гггг"
                maxLength={10}
                required
              />
              <label className="field">
                <span className="field-label">Пол</span>
                <select name="gender" defaultValue="" required>
                  <option value="" disabled>
                    Выберите пол
                  </option>
                  <option value="female">Женщина</option>
                  <option value="male">Мужчина</option>
                  <option value="other">Другое</option>
                </select>
              </label>
              <label className="field">
                <span className="field-label">Кого ищу</span>
                <select name="looking_for" defaultValue="" required>
                  <option value="" disabled>
                    Выберите вариант
                  </option>
                  <option value="all">Всех</option>
                  <option value="women">Женщин</option>
                  <option value="men">Мужчин</option>
                </select>
              </label>
              <label className="field">
                <span className="field-label">Цель знакомства</span>
                <select name="goal" defaultValue="" required>
                  <option value="" disabled>
                    Выберите цель
                  </option>
                  <option value="relationships">Серьёзные отношения</option>
                  <option value="friends">Дружба</option>
                  <option value="interests">Общение и интересы</option>
                </select>
              </label>
              <label className="field">
                <span className="field-label">Город</span>
                <select name="city_id" defaultValue="" required style={{ width: "100%" }}>
                  <option value="" disabled>
                    Выберите город
                  </option>
                  {reference.cities.map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.name_ru}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {isRegister && (
              <label className="field">
                <span className="field-label">
                  Немного о себе
                  <small>необязательно</small>
                </span>
                <textarea
                  name="about"
                  rows={3}
                  maxLength={500}
                  placeholder="Расскажите немного о себе, ваших интересах и целях..."
                  style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid var(--line)", fontFamily: "inherit", fontSize: "inherit", resize: "vertical" }}
                />
              </label>
          )}
          <Field
            label="Пароль"
            name="password"
            type="password"
            placeholder="Не менее 8 символов"
            autoComplete={isRegister ? "new-password" : "current-password"}
            required
          />

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn big" type="submit" disabled={busy}>
            {busy ? "Подождите…" : isRegister ? "Создать профиль" : "Войти"}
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
