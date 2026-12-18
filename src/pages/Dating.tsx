import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Icon } from "../components/Icon";
import { Tile } from "../components/Tile";
import { api, apiMessage, post } from "../api";
import type { CupidOverview, ArrowResult, DiscoverItem, DiscoverPage } from "../api";
import type { Person } from "../data";

interface Filters {
  min: number;
  max: number;
  gender: string;
  city: string;
  interest: string;
  goal: string;
}

interface Card {
  id: number;
  name: string;
  age: number;
  birthDate: string;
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
}

const anyone: Filters = {
  min: 18,
  max: 100,
  gender: "Все",
  city: "Любой",
  interest: "Любые",
  goal: "Любая",
};
const palette = ["#f2c9d2", "#e3d3ee", "#f6dcc4", "#cfe3dc", "#e8d5c4"];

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

function genderLabel(gender: string | null): string {
  if (gender === "female") return "Женщины";
  if (gender === "male") return "Мужчины";
  if (gender === "other") return "Другое";
  return "Все";
}

function toCard(item: DiscoverItem, index: number): Card {
  return {
    id: item.id,
    name: item.name,
    age: ageOf(item.birth_date),
    birthDate: item.birth_date,
    about: item.about ?? "",
    quote: item.quote ?? "",
    zodiac: item.zodiac ?? "",
    city: item.city?.name_ru ?? "Без города",
    gender: genderLabel(item.gender),
    goal: item.looking_for ?? "",
    interests: item.interests,
    online: item.online,
    photo_url: item.photo_url,
    accepts_cupid_arrows: item.accepts_cupid_arrows,
    shared: item.shared_interests_count,
    color: palette[index % palette.length],
  };
}

function toPerson(card: Card): Person {
  return {
    id: card.id,
    name: card.name,
    age: card.age,
    city: card.city,
    job: card.about,
    birthDate: card.birthDate,
    zodiac: card.zodiac,
    quote: card.quote,
    gender: card.gender === "Мужчины" ? "Мужчины" : "Женщины",
    goal: card.goal,
    interests: card.interests,
    distance: 0,
    online: card.online,
    color: card.color,
    photo: card.photo_url ?? undefined,
  };
}

function activeCount(f: Filters): number {
  return [
    f.gender !== "Все",
    f.city !== "Любой",
    f.interest !== "Любые",
    f.goal !== "Любая",
    f.min > 18 || f.max < 100,
  ].filter(Boolean).length;
}

function fits(card: Card, f: Filters): boolean {
  return (
    card.age >= f.min &&
    card.age <= f.max &&
    (f.gender === "Все" || card.gender === f.gender) &&
    (f.city === "Любой" || card.city === f.city) &&
    (f.interest === "Любые" || card.interests.includes(f.interest)) &&
    (f.goal === "Любая" || card.goal === f.goal)
  );
}

interface SelectProps {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}

function Select({ label, value, options, onChange }: SelectProps) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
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
  const [sent, setSent] = useState<number[]>([]);
  const [applied, setApplied] = useState<Filters>(anyone);
  const [draft, setDraft] = useState<Filters>(anyone);
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useState<"cards" | "feed">("cards");
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState("");
  const [arrowOpen, setArrowOpen] = useState(false);
  const [arrowText, setArrowText] = useState("");

  function load() {
    Promise.all([api<DiscoverPage>("/discover?limit=50"), api<CupidOverview>("/cupid")])
      .then(([page, cupid]) => {
        setCards(page.items.map(toCard));
        setRemaining(cupid.remaining);
      })
      .catch((error: unknown) => setNote(apiMessage(error)));
  }

  useEffect(load, []);

  const list = cards.filter((card) => fits(card, applied));
  const card = list[index];
  const cityOptions = ["Любой", ...new Set(cards.map((c) => c.city))];
  const interestOptions = ["Любые", ...new Set(cards.flatMap((c) => c.interests))];
  const goalOptions = ["Любая", ...new Set(cards.map((c) => c.goal).filter(Boolean))];
  const canSend = card !== undefined && remaining > 0 && card.accepts_cupid_arrows && !sent.includes(card.id);

  function set<K extends keyof Filters>(key: K, value: Filters[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function applyFilters(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setApplied(draft);
    setIndex(0);
  }

  function resetFilters() {
    setDraft(anyone);
    setApplied(anyone);
    setIndex(0);
    load();
  }

  async function react(isLike: boolean) {
    if (!card) return;
    const name = card.name;
    try {
      await post("/likes", { to_user_id: card.id, is_like: isLike });
      setCards(cards.filter((c) => c.id !== card.id));
      setNote(isLike ? `Вам понравилась ${name}` : "Анкета пропущена");
    } catch (error) {
      setNote(apiMessage(error));
    }
  }

  function openArrow() {
    if (!canSend) return;
    setArrowText("");
    setArrowOpen(true);
  }

  async function sendArrow(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!card) return;
    const body = arrowText.trim();
    if (!body) return;
    try {
      const result = await post<ArrowResult>("/cupid", { to_user_id: card.id, body });
      setRemaining(result.remaining);
      setSent([...sent, card.id]);
      setArrowOpen(false);
      setArrowText("");
      setNote(`Стрела отправлена ${card.name}. Осталось ${result.remaining} из 3`);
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
          <div className="segmented" role="group" aria-label="Вид списка">
            {viewOptions.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>
                {label}
              </button>
            ))}
          </div>
          <span className="count" aria-label={`Осталось стрел: ${remaining} из 3`}>
            Стрел: {remaining}/3
          </span>
          <button
            type="button"
            className="btn btn-light"
            aria-expanded={showFilters}
            onClick={() => setShowFilters(!showFilters)}
          >
            <Icon name="filter" size={18} /> Фильтры <span className="count">{activeCount(applied)}</span>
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
                onChange={(e) => set("min", Number(e.target.value))}
              />
              <span aria-hidden="true">–</span>
              <input
                type="number"
                min="18"
                max="100"
                aria-label="Возраст до"
                value={draft.max}
                onChange={(e) => set("max", Number(e.target.value))}
              />
            </div>
          </fieldset>
          <Select label="Кого ищем" value={draft.gender} options={["Все", "Женщины", "Мужчины", "Другое"]} onChange={(v) => set("gender", v)} />
          <Select label="Город" value={draft.city} options={cityOptions} onChange={(v) => set("city", v)} />
          <Select label="Интересы" value={draft.interest} options={interestOptions} onChange={(v) => set("interest", v)} />
          <Select label="Цель" value={draft.goal} options={goalOptions} onChange={(v) => set("goal", v)} />
          <button className="btn" type="submit">Показать</button>
        </form>
      )}

      <p className="toast" role="status">{note}</p>

      {view === "feed" ? (
        list.length === 0 ? (
          <Empty onReset={resetFilters} />
        ) : (
          <div className="grid">
            {list.map((c) => (
              <Tile key={c.id} person={toPerson(c)}>
                <p className="small">{c.about}</p>
                <div className="chips">
                  {c.interests.map((i) => (
                    <span key={i} className="chip">{i}</span>
                  ))}
                </div>
              </Tile>
            ))}
          </div>
        )
      ) : card ? (
        <section className="deck" aria-label="Анкета">
          {card.shared > 0 && <p className="match-chip">Общих интересов: {card.shared}</p>}
          <article className="profile-card" style={{ background: card.color }}>
            {card.photo_url ? (
              <img className="profile-photo" src={card.photo_url} alt="" />
            ) : (
              <span className="initial" aria-hidden="true">{card.name[0]}</span>
            )}
            <div className="profile-info">
              <h2>
                {card.name}, {card.age}
                {card.online && <span className="online" role="img" aria-label="Сейчас онлайн" />}
              </h2>
              <p className="small">
                {card.city}
                {card.zodiac ? ` · ${card.zodiac}` : ""}
                {card.goal ? ` · ${card.goal}` : ""}
              </p>
              {card.quote && <p className="small muted">«{card.quote}»</p>}
              <p>{card.about}</p>
              <div className="tags">
                {card.interests.map((i) => (
                  <span key={i}>{i}</span>
                ))}
              </div>
            </div>
          </article>

          {!card.accepts_cupid_arrows && (
            <p className="small muted">Этот пользователь не принимает Стрелы Купидона</p>
          )}
          {remaining === 0 && (
            <p className="small muted">Стрелы Купидона на этот месяц закончились</p>
          )}

          {arrowOpen && canSend && (
            <form className="panel arrow-form" onSubmit={sendArrow}>
              <label htmlFor="cupid-body">Стрела Купидона — одно короткое сообщение</label>
              <textarea
                id="cupid-body"
                maxLength={200}
                rows={3}
                value={arrowText}
                onChange={(e) => setArrowText(e.target.value)}
                placeholder="Например: Мне понравился ваш взгляд на путешествия"
              />
              <div className="arrow-form-row">
                <span className="small muted">{arrowText.length}/200 · осталось {remaining} из 3</span>
                <button type="button" className="btn btn-light" onClick={() => setArrowOpen(false)}>
                  Отмена
                </button>
                <button type="submit" className="btn" disabled={!arrowText.trim()}>
                  Отправить стрелу
                </button>
              </div>
            </form>
          )}

          <div className="actions">
            <button type="button" className="act" onClick={() => void react(false)}>
              <span className="round"><Icon name="close" size={24} /></span>
              Пропустить
            </button>
            {canSend && (
              <button type="button" className="act" onClick={openArrow}>
                <span className="round"><Icon name="star" size={24} /></span>
                Стрела Купидона
              </button>
            )}
            {sent.includes(card.id) && <p className="small muted">Стрела отправлена, ждём ответа</p>}
            <button type="button" className="act primary" onClick={() => void react(true)}>
              <span className="round"><Icon name="heart" size={24} /></span>
              Нравится
            </button>
          </div>
        </section>
      ) : (
        <Empty onReset={resetFilters} />
      )}
    </>
  );
}

function Empty({ onReset }: { onReset: () => void }) {
  return (
    <div className="panel empty">
      <h2>Анкеты закончились</h2>
      <p className="muted">Попробуйте расширить фильтры, чтобы увидеть больше людей.</p>
      <button type="button" className="btn" onClick={onReset}>Сбросить фильтры</button>
    </div>
  );
}
