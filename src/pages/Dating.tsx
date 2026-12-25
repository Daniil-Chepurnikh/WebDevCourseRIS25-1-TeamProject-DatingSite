import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { CupidArrows, CupidArrowIcon } from "../components/CupidArrows";
import { Icon } from "../components/Icon";
import { ReportDialog } from "../components/ReportDialog";
import { Tile } from "../components/Tile";
import { api, apiMessage, blockUser, goalLabels, photoSrc, post, sendReport } from "../api";
import type {
  CupidOverview,
  ArrowResult,
  DiscoverItem,
  DiscoverPage,
  Me,
  Person,
  Reference,
} from "../api";

interface Filters {
  min: number;
  max: number;
  anyAge: boolean;
  gender: string;
  city: string;
  interest: string;
  goal: string;
}

interface Card {
  id: number;
  name: string;
  age: number;
  about: string;
  quote: string;
  zodiac: string;
  city: string;
  gender: string;
  goal: string;
  interests: string[];
  online: boolean;
  photo_url: string | null;
  accepts_cupid_arrows: boolean;
  shared: number;
  color: string;
  incomingArrow: { id: number; body: string; fromName: string } | null;
}

interface SelectOption {
  value: string;
  label: string;
}

const defaultFilters: Filters = {
  min: 18,
  max: 100,
  anyAge: false,
  gender: "",
  city: "",
  interest: "",
  goal: "",
};
const palette = [
  "var(--avatar-1)",
  "var(--avatar-2)",
  "var(--avatar-3)",
  "var(--avatar-4)",
  "var(--avatar-5)",
];
function ageOf(birthDate: string): number {
  const birth = new Date(birthDate);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  if (
    today.getMonth() < birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())
  ) {
    age -= 1;
  }
  return age;
}

function defaultAgeFilters(birthDate: string): Filters {
  const age = ageOf(birthDate);
  return {
    ...defaultFilters,
    min: Math.max(18, age - 7),
    max: Math.min(100, age + 7),
  };
}

function genderLabel(gender: string | null): string {
  if (gender === "female") return "Женщина";
  if (gender === "male") return "Мужчина";
  if (gender === "other") return "Другое";
  return "Пол не указан";
}

function toCard(item: DiscoverItem, index: number): Card {
  return {
    id: item.id,
    name: item.name,
    age: item.age,
    about: item.about ?? "",
    quote: item.quote ?? "",
    zodiac: item.zodiac ?? "",
    city: item.city?.name_ru ?? "Без города",
    gender: genderLabel(item.gender),
    goal: item.goal ? (goalLabels[item.goal] ?? item.goal) : "",
    interests: item.interests,
    online: item.online,
    photo_url: photoSrc(item.photo_url),
    accepts_cupid_arrows: item.accepts_cupid_arrows,
    shared: item.shared_interests_count,
    color: palette[index % palette.length],
    incomingArrow: item.incoming_arrow
      ? {
          id: item.incoming_arrow.id,
          body: item.incoming_arrow.body,
          fromName: item.incoming_arrow.from_name,
        }
      : null,
  };
}

function toPerson(card: Card): Person {
  return {
    id: card.id,
    name: card.name,
    age: card.age,
    city: card.city,
    job: card.about,
    zodiac: card.zodiac,
    quote: card.quote,
    gender:
      card.gender === "Мужчина"
        ? "Мужчины"
        : card.gender === "Женщина"
          ? "Женщины"
          : card.gender === "Другое"
            ? "Другое"
            : "Не указан",
    goal: card.goal,
    interests: card.interests,
    distance: 0,
    online: card.online,
    color: card.color,
    photo: card.photo_url ?? undefined,
  };
}

function discoveryPath(filters: Filters, cursor: string | null): string {
  const params = new URLSearchParams({
    min_age: String(filters.min),
    max_age: String(filters.max),
    any_age: String(filters.anyAge),
    limit: "20",
  });
  if (filters.gender) params.set("gender", filters.gender);
  if (filters.city) params.set("city_id", filters.city);
  if (filters.interest) params.set("interest_id", filters.interest);
  if (filters.goal) params.set("goal", filters.goal);
  if (cursor) params.set("cursor", cursor);
  return `/discover?${params.toString()}`;
}

function activeCount(filters: Filters): number {
  return [
    filters.gender !== "",
    filters.city !== "",
    filters.interest !== "",
    filters.goal !== "",
    filters.anyAge || filters.min > 18 || filters.max < 100,
  ].filter(Boolean).length;
}

interface SelectProps {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
}

function Select({ label, value, options, onChange }: SelectProps) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const viewOptions: Array<["cards" | "feed", string]> = [
  ["cards", "Карточки"],
  ["feed", "Лента"],
];

export function Dating() {
  const [cards, setCards] = useState<Card[]>([]);
  const [remaining, setRemaining] = useState(0);
  const [applied, setApplied] = useState<Filters>(defaultFilters);
  const [draft, setDraft] = useState<Filters>(defaultFilters);
  const [resetTo, setResetTo] = useState<Filters>(defaultFilters);
  const [reference, setReference] = useState<Reference>({ cities: [], interests: [] });
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useState<"cards" | "feed">("cards");
  const [note, setNote] = useState("");
  const [arrowOpen, setArrowOpen] = useState(false);
  const [arrowText, setArrowText] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  async function load(filters: Filters, append = false) {
    const cursor = append ? nextCursor : null;
    if (append && !cursor) return;
    setLoading(true);
    try {
      const [page, cupid] = await Promise.all([
        api<DiscoverPage>(discoveryPath(filters, cursor)),
        append ? Promise.resolve(null) : api<CupidOverview>("/cupid"),
      ]);
      setCards((current) => {
        const newCards = page.items.map((item, index) =>
          toCard(item, append ? current.length + index : index),
        );
        return append ? [...current, ...newCards] : newCards;
      });
      setNextCursor(page.next_cursor);
      if (cupid) setRemaining(cupid.remaining);
      if (!append) {
        setApplied(filters);
        setArrowOpen(false);
        setArrowText("");
        setMenuOpen(false);
        setReportOpen(false);
      }
    } catch (error) {
      setNote(apiMessage(error));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([api<Me>("/me"), api<Reference>("/reference")])
      .then(async ([me, refs]) => {
        if (!active) return;
        const initialFilters = defaultAgeFilters(me.birth_date);
        setReference(refs);
        setDraft(initialFilters);
        setResetTo(initialFilters);
        setApplied(initialFilters);
        try {
          const [page, cupid] = await Promise.all([
            api<DiscoverPage>(discoveryPath(initialFilters, null)),
            api<CupidOverview>("/cupid"),
          ]);
          if (!active) return;
          setCards(page.items.map(toCard));
          setNextCursor(page.next_cursor);
          setRemaining(cupid.remaining);
        } catch (error) {
          if (active) setNote(apiMessage(error));
        } finally {
          if (active) setLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setNote(apiMessage(error));
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const card = cards[0];
  const canSend = card !== undefined && remaining > 0 && card.accepts_cupid_arrows;
  const cityOptions: SelectOption[] = [
    { value: "", label: "Любой город" },
    ...reference.cities.map((city) => ({ value: String(city.id), label: city.name_ru })),
  ];
  const interestOptions: SelectOption[] = [
    { value: "", label: "Любые интересы" },
    ...reference.interests.map((interest) => ({
      value: String(interest.id),
      label: interest.name_ru,
    })),
  ];
  const genderOptions: SelectOption[] = [
    { value: "", label: "Любой пол" },
    { value: "female", label: "Женщина" },
    { value: "male", label: "Мужчина" },
    { value: "other", label: "Другое" },
  ];
  const goalOptions: SelectOption[] = [
    { value: "", label: "Любая цель" },
    ...Object.entries(goalLabels).map(([value, label]) => ({ value, label })),
  ];

  function set<K extends keyof Filters>(key: K, value: Filters[K]) {
    setDraft((current) => {
      const next = { ...current, [key]: value };
      if (key === "min") {
        next.min = Math.min(100, Math.max(18, Number(value)));
        next.max = Math.max(next.max, next.min);
      }
      if (key === "max") {
        next.max = Math.min(100, Math.max(18, Number(value)));
        next.min = Math.min(next.min, next.max);
      }
      return next;
    });
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void load(draft);
  }

  function resetFilters() {
    setDraft(resetTo);
    void load(resetTo);
  }

  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(""), 3000);
    return () => window.clearTimeout(timer);
  }, [note]);

  async function react(isLike: boolean) {
    if (!card) return;
    try {
      await post("/likes", { to_user_id: card.id, is_like: isLike });
      setCards((current) => current.filter((candidate) => candidate.id !== card.id));
      setMenuOpen(false);
      setReportOpen(false);
      setNote("");
    } catch (error) {
      setNote(apiMessage(error));
    }
  }

  async function blockCard() {
    if (!card) return;
    const target = card;
    setMenuOpen(false);
    try {
      await blockUser(target.id);
      setCards((current) => current.filter((candidate) => candidate.id !== target.id));
      setReportOpen(false);
      setNote("Пользователь заблокирован");
    } catch (error) {
      setNote(apiMessage(error));
    }
  }

  async function submitReport(reason: string) {
    if (!card) return;
    await sendReport(card.id, reason, "profile");
    setReportOpen(false);
    setNote("Жалоба отправлена");
  }

  function openArrow() {
    if (!canSend) return;
    setArrowText("");
    setArrowOpen(true);
  }

  async function sendArrow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!card) return;
    const target = card;
    const body = arrowText.trim();
    if (!body) return;
    try {
      const result = await post<ArrowResult>("/cupid", { to_user_id: target.id, body });
      setRemaining(result.remaining);
      setCards((current) => current.filter((candidate) => candidate.id !== target.id));
      setArrowOpen(false);
      setArrowText("");
      setNote(
        result.remaining > 0
          ? `Стрела отправлена пользователю ${target.name}. Осталось ${result.remaining} из 3`
          : `Стрела отправлена пользователю ${target.name}. На этой неделе стрел не осталось`,
      );
    } catch (error) {
      setNote(apiMessage(error));
    }
  }

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Знакомства</h1>
          <p className="muted">Находите людей, с которыми вам по пути</p>
        </div>
        <div className="toolbar">
          <fieldset className="segmented">
            <legend className="sr-only">Вид списка</legend>
            {viewOptions.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>
                {label}
              </button>
            ))}
          </fieldset>
          <CupidArrows remaining={remaining} />
          <button
            type="button"
            className="btn btn-light"
            aria-expanded={showFilters}
            onClick={() => setShowFilters(!showFilters)}
          >
            <Icon name="filter" size={18} /> Фильтры{" "}
            <span className="count">{activeCount(applied)}</span>
          </button>
        </div>
      </header>

      {showFilters && (
        <form className="filters" onSubmit={applyFilters}>
          <fieldset className="field age">
            <legend className="field-label">Возраст</legend>
            <div>
              <input
                type="number"
                min="18"
                max="100"
                aria-label="Возраст от"
                value={draft.min}
                disabled={draft.anyAge}
                onChange={(event) => set("min", Number(event.target.value))}
              />
              <span aria-hidden="true">–</span>
              <input
                type="number"
                min="18"
                max="100"
                aria-label="Возраст до"
                value={draft.max}
                disabled={draft.anyAge}
                onChange={(event) => set("max", Number(event.target.value))}
              />
              <label className="age-any">
                <input
                  type="checkbox"
                  checked={draft.anyAge}
                  onChange={(event) => set("anyAge", event.target.checked)}
                />{" "}
                Любой возраст (18+)
              </label>
            </div>
          </fieldset>
          <Select
            label="Кого ищем"
            value={draft.gender}
            options={genderOptions}
            onChange={(value) => set("gender", value)}
          />
          <Select
            label="Город"
            value={draft.city}
            options={cityOptions}
            onChange={(value) => set("city", value)}
          />
          <Select
            label="Интересы"
            value={draft.interest}
            options={interestOptions}
            onChange={(value) => set("interest", value)}
          />
          <Select
            label="Цель"
            value={draft.goal}
            options={goalOptions}
            onChange={(value) => set("goal", value)}
          />
          <button className="btn" type="submit" disabled={loading}>
            Показать
          </button>
        </form>
      )}

      <p className="toast" role="status">
        {note}
      </p>

      {loading && cards.length === 0 ? (
        <p className="muted">Загружаем анкеты…</p>
      ) : view === "feed" ? (
        cards.length === 0 ? (
          <Empty onReset={resetFilters} />
        ) : (
          <div className="grid">
            {cards.map((candidate) => (
              <Tile key={candidate.id} person={toPerson(candidate)}>
                <p className="small">{candidate.about}</p>
                <div className="chips">
                  {candidate.interests.map((interest) => (
                    <span key={interest} className="chip">
                      {interest}
                    </span>
                  ))}
                </div>
              </Tile>
            ))}
          </div>
        )
      ) : card ? (
        <section className="deck" aria-label="Анкета">
          {card.shared > 0 && <p className="match-chip">Общих интересов: {card.shared}</p>}
          <div className="card-wrap">
            <article className="profile-card" style={{ background: card.color }}>
              {card.photo_url ? (
                <img className="profile-photo" src={card.photo_url} alt="" />
              ) : (
                <span className="initial" aria-hidden="true">
                  {card.name[0]}
                </span>
              )}
              <div className="profile-info">
                <h2>
                  {card.name}, {card.age}
                  {card.online && (
                    <span className="online-badge">
                      <span className="online" aria-hidden="true" />
                      Онлайн
                    </span>
                  )}
                </h2>
                <p className="small">
                  {card.city}
                  {card.zodiac ? ` · ${card.zodiac}` : ""}
                  {card.goal ? ` · ${card.goal}` : ""}
                </p>
                {card.quote && <p className="small muted">«{card.quote}»</p>}
                <p>{card.about}</p>
                <div className="tags">
                  {card.interests.map((interest) => (
                    <span key={interest}>{interest}</span>
                  ))}
                </div>
              </div>
            </article>
            <div className="card-menu">
              <button
                type="button"
                className="icon-btn"
                aria-label="Действия безопасности"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((value) => !value)}
              >
                <span aria-hidden="true">⋯</span>
              </button>
              {menuOpen && (
                <div className="menu" role="menu" aria-label="Действия безопасности">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setReportOpen(true);
                    }}
                  >
                    Пожаловаться
                  </button>
                  <button type="button" role="menuitem" onClick={() => void blockCard()}>
                    Заблокировать
                  </button>
                </div>
              )}
            </div>
          </div>

          {card.incomingArrow && (
            <section className="cupid-arrival" aria-label="Входящая стрела Купидона">
              <strong>Вам прилетела стрела Купидона!</strong>
              <p>
                {`Пользователь ${card.incomingArrow.fromName} прислал(а) Вам сообщение : "${card.incomingArrow.body}"`}
              </p>
            </section>
          )}

          {!card.accepts_cupid_arrows && (
            <p className="small muted">Этот пользователь не принимает Стрелы Купидона</p>
          )}
          {remaining === 0 && (
            <p className="small muted">Стрелы Купидона на эту неделю закончились</p>
          )}

          {arrowOpen && canSend ? (
            <form className="panel arrow-form" onSubmit={sendArrow}>
              <label htmlFor="cupid-body">Стрела Купидона — одно короткое сообщение</label>
              <textarea
                id="cupid-body"
                maxLength={200}
                rows={3}
                value={arrowText}
                onChange={(event) => setArrowText(event.target.value)}
                placeholder="Например: Мне понравился ваш взгляд на путешествия"
              />
              <div className="arrow-form-row">
                <span className="small muted">
                  {arrowText.length}/200 · осталось {remaining} из 3
                </span>
                <button type="button" className="btn btn-light" onClick={() => setArrowOpen(false)}>
                  Отмена
                </button>
                <button type="submit" className="btn" disabled={!arrowText.trim()}>
                  Отправить стрелу
                </button>
              </div>
            </form>
          ) : (
            <div className="actions">
              <button type="button" className="act" onClick={() => void react(false)}>
                <span className="round">
                  <Icon name="close" size={24} />
                </span>
                Пропустить
              </button>
              {canSend && (
                <button type="button" className="act" onClick={openArrow}>
                  <span className="round">
                    <CupidArrowIcon size={24} />
                  </span>
                  Стрела Купидона
                </button>
              )}
              <button type="button" className="act primary" onClick={() => void react(true)}>
                <span className="round">
                  <Icon name="heart" size={24} />
                </span>
                Нравится
              </button>
            </div>
          )}
        </section>
      ) : (
        <Empty onReset={resetFilters} />
      )}

      {reportOpen && card && (
        <ReportDialog
          title={`Пожаловаться на ${card.name}`}
          onCancel={() => setReportOpen(false)}
          onSubmit={submitReport}
        />
      )}

      {nextCursor && (
        <div className="center" style={{ marginTop: "24px" }}>
          <button
            type="button"
            className="btn btn-light"
            disabled={loading}
            onClick={() => void load(applied, true)}
          >
            {loading ? "Загрузка…" : "Загрузить ещё анкеты"}
          </button>
        </div>
      )}
    </>
  );
}

function Empty({ onReset }: { onReset: () => void }) {
  return (
    <div className="panel empty">
      <h2>Анкеты закончились</h2>
      <p className="muted">Попробуйте расширить фильтры, чтобы увидеть больше людей.</p>
      <button type="button" className="btn" onClick={onReset}>
        Сбросить фильтры
      </button>
    </div>
  );
}
