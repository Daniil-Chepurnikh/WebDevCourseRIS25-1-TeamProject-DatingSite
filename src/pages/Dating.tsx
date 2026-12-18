import { useState } from "react";
import type { FormEvent } from "react";
import Icon from "../components/Icon";
import Tile from "../components/Tile";
import { me, people, cities, interestOptions, goals, genders, is_possible } from "../data";
import type { Filters } from "../data";

const anyone: Filters = { min: 18, max: 99, gender: "Все", city: "Любой", interest: "Любые", goal: "Любая" };
const start: Filters = { ...anyone, min: 24, max: 34, city: "Москва" };

type View = "cards" | "feed";

// Number shown on the "Фильтры" button
function activeCount(f: Filters): number {
  const changed = [
    f.gender !== "Все",
    f.city !== "Любой",
    f.interest !== "Любые",
    f.goal !== "Любая",
    f.min > 18 || f.max < 99,
  ];
  return changed.filter(Boolean).length;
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

const viewOptions: Array<[View, string]> = [
  ["cards", "Карточки"],
  ["feed", "Лента"],
];

export default function Dating() {
  const [applied, setApplied] = useState<Filters>(start);
  const [draft, setDraft] = useState<Filters>(start);
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useState<View>("cards");
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState("");

  const list = people.filter((p) => is_possible(p, applied));
  const person = list[index];
  const shared = person ? person.interests.filter((i) => me.interests.includes(i)) : [];

  function set<K extends keyof Filters>(key: K, value: Filters[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function applyFilters(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setApplied(draft);
    setIndex(0);
    setNote("");
  }

  function resetFilters() {
    setDraft(anyone);
    setApplied(anyone);
    setIndex(0);
  }

  function answer(text: string) {
    setNote(text);
    setIndex(index + 1);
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
          <button type="button" className="btn btn-light" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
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
                max="99"
                aria-label="Возраст от"
                value={draft.min}
                onChange={(e) => set("min", Number(e.target.value))}
              />
              <span aria-hidden="true">–</span>
              <input
                type="number"
                min="18"
                max="99"
                aria-label="Возраст до"
                value={draft.max}
                onChange={(e) => set("max", Number(e.target.value))}
              />
            </div>
          </fieldset>
          <Select label="Кого ищем" value={draft.gender} options={genders} onChange={(v) => set("gender", v)} />
          <Select label="Город" value={draft.city} options={cities} onChange={(v) => set("city", v)} />
          <Select label="Интересы" value={draft.interest} options={interestOptions} onChange={(v) => set("interest", v)} />
          <Select label="Цель" value={draft.goal} options={goals} onChange={(v) => set("goal", v)} />
          <button className="btn" type="submit">
            Показать
          </button>
        </form>
      )}

      <p className="toast" role="status">
        {note}
      </p>

      {view === "feed" ? (
        list.length === 0 ? (
          <Empty onReset={resetFilters} />
        ) : (
          <div className="grid">
            {list.map((p) => (
              <Tile key={p.id} person={p}>
                <p className="small">{p.job}</p>
                <div className="chips">
                  {p.interests.map((i) => (
                    <span key={i} className="chip">
                      {i}
                    </span>
                  ))}
                </div>
              </Tile>
            ))}
          </div>
        )
      ) : person ? (
        <section className="deck" aria-label="Анкета">
          {shared.length > 0 && <p className="match-chip">Общих интересов: {shared.length}</p>}
          <article className="profile-card" style={{ background: person.color }}>
            <span className="initial" aria-hidden="true">
              {person.name[0]}
            </span>
            <div className="profile-info">
              <h2>
                {person.name}, {person.age}
                {person.online && <span className="online" role="img" aria-label="Сейчас онлайн" />}
              </h2>
              <p className="small">
                {person.city} · {person.distance} км · {person.zodiac}
              </p>
              {person.quote && <p className="small muted">«{person.quote}»</p>}
              <p>{person.job}</p>
              <div className="tags">
                {person.interests.map((i) => (
                  <span key={i}>{i}</span>
                ))}
              </div>
            </div>
          </article>
          <div className="actions">
            <button type="button" className="act" onClick={() => answer("Анкета пропущена")}>
              <span className="round">
                <Icon name="close" size={24} />
              </span>
              Пропустить
            </button>
            <button type="button" className="act" onClick={() => answer(`Комплимент для ${person.name} отправлен`)}>
              <span className="round">
                <Icon name="star" size={24} />
              </span>
              Комплимент
            </button>
            <button type="button" className="act primary" onClick={() => answer(`Вам понравилась ${person.name}`)}>
              <span className="round">
                <Icon name="heart" size={24} />
              </span>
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
      <button type="button" className="btn" onClick={onReset}>
        Сбросить фильтры
      </button>
    </div>
  );
}
