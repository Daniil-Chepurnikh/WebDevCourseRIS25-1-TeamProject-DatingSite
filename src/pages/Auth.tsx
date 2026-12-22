import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, InputHTMLAttributes } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "../components/Logo";
import { Icon } from "../components/Icon";
import { AccessibilitySwitcher } from "../components/AccessibilitySwitcher";
import { ApiError, api, post } from "../api";
import type { Reference } from "../api";

export type AuthMode = "login" | "register";

interface BirthBounds {
  min: string;
  max: string;
}

interface AuthFormState {
  name: string;
  email: string;
  phone: string;
  birth: string;
  gender: string;
  looking_for: string;
  goal: string;
  city_id: string;
  quote: string;
  password: string;
}

const INITIAL_FORM: AuthFormState = {
  name: "",
  email: "",
  phone: "",
  birth: "",
  gender: "",
  looking_for: "",
  goal: "",
  city_id: "",
  quote: "",
  password: "",
};

const FIELD_SLOT_HEIGHT = 82;

function formatBirthDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

function maskBirthDate(raw: string): string {
  const trimmed = raw.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${day}/${month}/${year}`;
  }

  const digits = trimmed.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function normalizeBirthDate(value: string): string | null {
  const trimmed = value.trim();
  const slashed = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (slashed) {
    const [, day, month, year] = slashed;
    return `${year}-${month}-${day}`;
  }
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
  if (!iso) return "Дата рождения должна быть указана в формате дд/мм/гггг, например 15/05/1995.";
  if (!isRealCalendarDate(iso))
    return "Проверьте дату рождения: такого дня не существует. Используйте формат дд/мм/гггг.";
  if (iso < bounds.min || iso > bounds.max)
    return `Регистрация доступна только с 18 лет (от 18 до 100 лет: с ${formatBirthDate(bounds.min)} по ${formatBirthDate(bounds.max)}).`;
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

function LabelText({
  label,
  hint,
  required,
}: {
  label: string;
  hint?: string;
  required?: boolean;
}) {
  return (
    <span className="field-label">
      <span>
        {label}
        {required && (
          <span className="req" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </span>
      {hint && <small>{hint}</small>}
    </span>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
}

function Field({ label, hint, required, ...inputProps }: FieldProps) {
  return (
    <label className="field">
      <LabelText label={label} hint={hint} required={required} />
      <input required={required} {...inputProps} />
    </label>
  );
}

function BirthDateField({
  value,
  onChange,
  bounds,
}: {
  value: string;
  onChange: (next: string) => void;
  bounds: BirthBounds;
}) {
  const pickerRef = useRef<HTMLInputElement>(null);
  const isoValue = useMemo(() => {
    const normalized = normalizeBirthDate(value);
    return normalized && isRealCalendarDate(normalized) ? normalized : "";
  }, [value]);

  const openCalendar = () => {
    const input = pickerRef.current;
    if (!input) return;
    if (typeof input.showPicker === "function") {
      try {
        input.showPicker();
        return;
      } catch {
        // Fallback below
      }
    }
    input.focus();
    input.click();
  };

  return (
    <div className="field">
      <label htmlFor="birth-input" className="field-label">
        <span>
          Дата рождения
          <span className="req" aria-hidden="true">
            {" "}
            *
          </span>
        </span>
        <small>18+ • дд/мм/гггг</small>
      </label>
      <div className="date-input-wrap">
        <input
          id="birth-input"
          name="birth"
          type="text"
          inputMode="numeric"
          autoComplete="bday"
          placeholder="дд/мм/гггг"
          maxLength={10}
          value={value}
          onChange={(e) => onChange(maskBirthDate(e.target.value))}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            if (text) {
              e.preventDefault();
              onChange(maskBirthDate(text));
            }
          }}
          required
        />
        <button
          type="button"
          className="date-picker-btn"
          onClick={openCalendar}
          aria-label="Выбрать дату в календаре"
          title="Выбрать дату в календаре"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        </button>
        <input
          ref={pickerRef}
          type="date"
          className="date-picker-hidden"
          tabIndex={-1}
          aria-hidden="true"
          min={bounds.min}
          max={bounds.max}
          value={isoValue}
          onChange={(e) => {
            if (e.target.value) onChange(formatBirthDate(e.target.value));
          }}
        />
      </div>
    </div>
  );
}

function PasswordField({
  value,
  onChange,
  isRegister,
}: {
  value: string;
  onChange: (next: string) => void;
  isRegister: boolean;
}) {
  const [show, setShow] = useState(false);

  return (
    <div className="field">
      <label htmlFor="password-input" className="field-label">
        <span>
          Пароль
          <span className="req" aria-hidden="true">
            {" "}
            *
          </span>
        </span>
      </label>
      <div className="date-input-wrap">
        <input
          id="password-input"
          name="password"
          type={show ? "text" : "password"}
          placeholder="Не менее 8 символов"
          autoComplete={isRegister ? "new-password" : "current-password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
        />
        <button
          type="button"
          className="date-picker-btn"
          onClick={() => setShow((prev) => !prev)}
          aria-label={show ? "Скрыть пароль" : "Показать пароль"}
          title={show ? "Скрыть пароль" : "Показать пароль"}
        >
          {show ? (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.8 21.8 0 0 1 5.06-5.94" />
              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          ) : (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}

interface AuthProps {
  mode: AuthMode;
}

export function Auth({ mode }: AuthProps) {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const [form, setForm] = useState<AuthFormState>(INITIAL_FORM);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState<Reference>({
    cities: [],
    interests: [],
  });
  const [page, setPage] = useState(0);
  const [fieldsPerPage, setFieldsPerPage] = useState<number>(10);
  const slotRef = useRef<HTMLDivElement>(null);

  const bounds = useMemo(() => birthDateBounds(), []);

  const [prevMode, setPrevMode] = useState(mode);
  if (prevMode !== mode) {
    setPrevMode(mode);
    setPage(0);
    setError("");
  }

  const update = useCallback(<K extends keyof AuthFormState>(key: K, value: AuthFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  }, []);

  useEffect(() => {
    if (!isRegister) return;
    let active = true;
    api<Reference>("/reference")
      .then((data) => {
        if (active) setReference(data);
      })
      .catch(() => {
        // Форма работает и без списка городов; сервер проверит при отправке.
      });
    return () => {
      active = false;
    };
  }, [isRegister]);

  // Адаптивно считаем, сколько полей помещается на одну страницу без прокрутки
  useEffect(() => {
    if (!isRegister) {
      setFieldsPerPage(10);
      return;
    }
    const el = slotRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const recalc = () => {
      const h = el.clientHeight;
      if (h <= 0) return; // jsdom / скрытый контейнер: показываем все поля
      const fit = Math.max(2, Math.floor((h + 12) / FIELD_SLOT_HEIGHT));
      setFieldsPerPage(fit);
    };

    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isRegister]);

  const registerItems = useMemo(
    () => [
      {
        key: "name",
        node: (
          <Field
            key="name"
            label="Имя"
            name="name"
            type="text"
            placeholder="Как вас зовут?"
            autoComplete="given-name"
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            required
          />
        ),
      },
      {
        key: "email",
        node: (
          <Field
            key="email"
            label="Электронная почта"
            name="email"
            type="email"
            placeholder="name@example.ru"
            autoComplete="email"
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
            required
          />
        ),
      },
      {
        key: "birth",
        node: (
          <BirthDateField
            key="birth"
            value={form.birth}
            onChange={(next) => update("birth", next)}
            bounds={bounds}
          />
        ),
      },
      {
        key: "phone",
        node: (
          <Field
            key="phone"
            label="Телефон"
            hint="необязательно"
            name="phone"
            type="tel"
            placeholder="+7 999 000-00-00"
            autoComplete="tel"
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
          />
        ),
      },
      {
        key: "gender",
        node: (
          <label key="gender" className="field">
            <LabelText label="Пол" required />
            <select
              name="gender"
              value={form.gender}
              onChange={(e) => update("gender", e.target.value)}
              required
            >
              <option value="" disabled>
                Выберите пол
              </option>
              <option value="female">Женщина</option>
              <option value="male">Мужчина</option>
              <option value="other">Другое</option>
            </select>
          </label>
        ),
      },
      {
        key: "looking_for",
        node: (
          <label key="looking_for" className="field">
            <LabelText label="Кого ищу" required />
            <select
              name="looking_for"
              value={form.looking_for}
              onChange={(e) => update("looking_for", e.target.value)}
              required
            >
              <option value="" disabled>
                Выберите вариант
              </option>
              <option value="all">Всех</option>
              <option value="women">Женщин</option>
              <option value="men">Мужчин</option>
            </select>
          </label>
        ),
      },
      {
        key: "goal",
        node: (
          <label key="goal" className="field">
            <LabelText label="Цель знакомства" required />
            <select
              name="goal"
              value={form.goal}
              onChange={(e) => update("goal", e.target.value)}
              required
            >
              <option value="" disabled>
                Выберите цель
              </option>
              <option value="relationships">Серьёзные отношения</option>
              <option value="friends">Дружба</option>
              <option value="interests">Общение и интересы</option>
            </select>
          </label>
        ),
      },
      {
        key: "city_id",
        node: (
          <label key="city_id" className="field">
            <LabelText label="Город" required={reference.cities.length > 0} />
            <select
              name="city_id"
              value={form.city_id}
              onChange={(e) => update("city_id", e.target.value)}
              required={reference.cities.length > 0}
            >
              <option value="">Выберите город</option>
              {reference.cities.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name_ru}
                </option>
              ))}
            </select>
          </label>
        ),
      },
      {
        key: "quote",
        node: (
          <Field
            key="quote"
            label="Короткая цитата"
            hint="необязательно"
            name="quote"
            type="text"
            maxLength={200}
            placeholder="Одна фраза о себе"
            value={form.quote}
            onChange={(e) => update("quote", e.target.value)}
          />
        ),
      },
      {
        key: "password",
        node: (
          <PasswordField
            key="password"
            value={form.password}
            onChange={(next) => update("password", next)}
            isRegister
          />
        ),
      },
    ],
    [form, bounds, reference.cities, update],
  );

  const totalPages = isRegister ? Math.max(1, Math.ceil(registerItems.length / fieldsPerPage)) : 1;
  const safePage = Math.min(page, totalPages - 1);
  const pageNumbers = useMemo(
    () => Array.from({ length: totalPages }, (_, idx) => idx + 1),
    [totalPages],
  );
  const visibleItems = isRegister
    ? registerItems.slice(safePage * fieldsPerPage, (safePage + 1) * fieldsPerPage)
    : [];

  const goToField = (key: string) => {
    const idx = registerItems.findIndex((item) => item.key === key);
    if (idx >= 0) {
      setPage(Math.floor(idx / fieldsPerPage));
    }
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const name = form.name.trim();
    const email = form.email.trim();
    const password = form.password;

    if (isRegister && !name) {
      goToField("name");
      return setError("Укажите имя.");
    }
    if (!email) {
      goToField("email");
      return setError("Укажите электронную почту.");
    }
    if (!isPlausibleEmail(email)) {
      goToField("email");
      return setError(
        "Проверьте адрес: он должен содержать @ и домен с точкой, например name@example.ru",
      );
    }
    if (isRegister) {
      const birthError = validateBirthDate(form.birth, bounds);
      if (birthError) {
        goToField("birth");
        return setError(birthError);
      }
      if (!form.gender) {
        goToField("gender");
        return setError("Выберите пол.");
      }
      if (!form.looking_for) {
        goToField("looking_for");
        return setError("Укажите, кого вы ищете.");
      }
      if (!form.goal) {
        goToField("goal");
        return setError("Выберите цель знакомства.");
      }
      if (reference.cities.length > 0 && !form.city_id) {
        goToField("city_id");
        return setError("Выберите город.");
      }
    }
    if (password.length < 8) {
      if (isRegister) goToField("password");
      return setError("Пароль должен быть не короче 8 символов");
    }

    setBusy(true);
    try {
      if (isRegister) {
        const birth = normalizeBirthDate(form.birth);
        if (!birth) {
          goToField("birth");
          return setError("Проверьте дату рождения.");
        }
        await post("/auth/register", {
          email,
          password,
          name,
          birth_date: birth,
          phone: normalizePhone(form.phone),
          gender: form.gender || undefined,
          city_id: form.city_id ? Number(form.city_id) : undefined,
          looking_for: form.looking_for || undefined,
          goal: form.goal || undefined,
          quote: form.quote.trim() || undefined,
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
        <div className="brand-stack">
          <Logo />
          <AccessibilitySwitcher />
        </div>
        <div className="auth-side-copy">
          <div className="faces" aria-hidden="true">
            {(["var(--avatar-2)", "var(--avatar-3)", "var(--avatar-5)"] as const).map(
              (color, index) => (
                <span
                  key={color}
                  className="avatar"
                  style={{ width: 52, height: 52, background: color, fontSize: 20 }}
                >
                  {["♡", "✦", "☺"][index]}
                </span>
              ),
            )}
          </div>
          <p className="auth-title">Найди того, с кем будешь собой.</p>
          <p className="muted">Тысячи людей уже нашли тех, с кем хочется быть ближе.</p>
        </div>
      </aside>

      <main className="auth-main">
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="auth-head">
            <Link to="/" className="back">
              <Icon name="back" size={16} /> На главную
            </Link>
            <h1>{isRegister ? "Создайте профиль" : "С возвращением"}</h1>
            <p className="muted">
              {isRegister
                ? "Пара минут — и можно начинать знакомиться"
                : "Войдите, чтобы продолжить общение"}
            </p>
          </div>

          <div className="auth-fields-slot" ref={slotRef}>
            <div className="auth-fields">
              {isRegister ? (
                visibleItems.map((item) => item.node)
              ) : (
                <>
                  <Field
                    label="Электронная почта"
                    name="email"
                    type="email"
                    placeholder="name@example.ru"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => update("email", e.target.value)}
                    required
                  />
                  <PasswordField
                    value={form.password}
                    onChange={(next) => update("password", next)}
                    isRegister={false}
                  />
                </>
              )}
            </div>
          </div>

          <div className="auth-foot">
            {isRegister && totalPages > 1 && (
              <nav className="auth-pager" aria-label="Страницы формы">
                <button
                  type="button"
                  className="btn btn-light auth-pager-btn"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Назад
                </button>
                <div className="auth-pager-dots">
                  {pageNumbers.map((pageNum) => {
                    const i = pageNum - 1;
                    return (
                      <button
                        key={`page-${pageNum}`}
                        type="button"
                        className={`auth-dot ${i === safePage ? "active" : ""}`}
                        aria-label={`Страница ${pageNum} из ${totalPages}`}
                        aria-current={i === safePage ? "step" : undefined}
                        onClick={() => setPage(i)}
                      />
                    );
                  })}
                  <span className="muted small">
                    {safePage + 1} / {totalPages}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-light auth-pager-btn"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                >
                  Далее
                </button>
              </nav>
            )}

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
              <Link to={isRegister ? "/login" : "/register"}>
                {isRegister ? "Войти" : "Создать"}
              </Link>
            </p>
          </div>
        </form>
      </main>
    </div>
  );
}
