import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icon";
import { people } from "../data";
import "./Campfire.css";

function getOrbitPosition(index: number, total: number) {
  // Начинаем сверху (12 часов) и распределяем равномерно по кругу
  const startAngle = total === 2 ? 0 : -Math.PI / 2;
  const angle = startAngle + (index / total) * Math.PI * 2;

  // Эллипс чуть шире по горизонтали, чтобы прямоугольные карточки не сталкивались
  const radiusX = total > 6 ? 390 : 330;
  const radiusY = total > 6 ? 255 : 220;

  return {
    x: Math.round(Math.cos(angle) * radiusX),
    y: Math.round(Math.sin(angle) * radiusY),
  };
}

const SPARKS = [
  { cx: 92, cy: 118, r: 2.2, cls: "spark-1" },
  { cx: 112, cy: 108, r: 1.8, cls: "spark-2" },
  { cx: 126, cy: 116, r: 2.4, cls: "spark-3" },
  { cx: 102, cy: 102, r: 1.6, cls: "spark-4" },
  { cx: 118, cy: 96, r: 2.0, cls: "spark-5" },
  { cx: 86, cy: 110, r: 1.5, cls: "spark-6" },
  { cx: 132, cy: 106, r: 1.7, cls: "spark-7" },
];

export function Campfire() {
  const matchedPeople = people.filter((p) => p.liked);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const toggleSelect = (id: number) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else if (selectedIds.length >= 3) {
      setSelectedIds([...selectedIds.slice(1), id]);
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const selectedPeople = matchedPeople.filter((p) => selectedIds.includes(p.id));
  const stageHeight = matchedPeople.length > 6 ? 700 : 620;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>У костра</h1>
          <p className="muted">Пространство взаимных симпатий и уютных бесед</p>
        </div>
      </header>

      {matchedPeople.length < 2 ? (
        <div className="campfire-container">
          <div className="panel campfire-scene" style={{ "--stage-h": "520px" } as CSSProperties}>
            <div className="campfire-orbit">
              <div className="campfire-center" role="img" aria-label="Потушенный костёр">
                <svg
                  className="campfire-svg"
                  viewBox="0 0 220 200"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  role="img"
                  aria-hidden="true"
                >
                  <defs>
                    <radialGradient id="cf-ground-dim" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#6b5a60" stopOpacity="0.15" />
                      <stop offset="100%" stopColor="#6b5a60" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <ellipse cx="110" cy="158" rx="88" ry="26" fill="url(#cf-ground-dim)" />
                  <ellipse cx="64" cy="146" rx="12" ry="7" fill="#504642" />
                  <ellipse cx="86" cy="142" rx="10" ry="6" fill="#5f544f" />
                  <ellipse cx="134" cy="142" rx="11" ry="6.5" fill="#574d48" />
                  <ellipse cx="156" cy="147" rx="12" ry="7" fill="#463d39" />
                  <ellipse cx="50" cy="162" rx="13" ry="7.5" fill="#635751" />
                  <ellipse cx="74" cy="169" rx="12" ry="7" fill="#4f4540" />
                  <ellipse cx="104" cy="172" rx="13" ry="6.5" fill="#6e615b" />
                  <ellipse cx="136" cy="170" rx="12" ry="7" fill="#524843" />
                  <ellipse cx="166" cy="163" rx="13" ry="7.5" fill="#5c514c" />
                  <ellipse cx="110" cy="148" rx="34" ry="11" fill="#3a302c" opacity="0.8" />
                  <circle cx="96" cy="150" r="3" fill="#2d2227" opacity="0.9" />
                  <circle cx="112" cy="152" r="3.5" fill="#251c20" opacity="0.9" />
                  <circle cx="124" cy="149" r="2.5" fill="#32282c" opacity="0.8" />
                  <g
                    opacity="0.4"
                    stroke="#9a878d"
                    strokeWidth="2"
                    strokeLinecap="round"
                    fill="none"
                  >
                    <path d="M104 134 C100 122 112 114 106 100 C102 90 110 82 105 70" />
                    <path d="M116 136 C122 124 110 116 118 102 C122 92 114 84 120 72" />
                  </g>
                  <g className="cf-logs">
                    <rect
                      x="54"
                      y="138"
                      width="112"
                      height="15"
                      rx="7"
                      transform="rotate(14 110 145)"
                      fill="#3e2a20"
                    />
                    <ellipse
                      cx="163"
                      cy="158"
                      rx="6"
                      ry="7.5"
                      transform="rotate(14 163 158)"
                      fill="#523a2c"
                    />
                    <rect
                      x="54"
                      y="140"
                      width="112"
                      height="15"
                      rx="7"
                      transform="rotate(-14 110 147)"
                      fill="#34231b"
                    />
                    <ellipse
                      cx="57"
                      cy="160"
                      rx="6"
                      ry="7.5"
                      transform="rotate(-14 57 160)"
                      fill="#422e23"
                    />
                    <rect x="86" y="150" width="48" height="12" rx="6" fill="#281a13" />
                  </g>
                </svg>
                <div className="campfire-caption" style={{ marginTop: "12px" }}>
                  <h2 className="h-small">У костра пока тихо</h2>
                  <p className="muted small" style={{ marginBottom: "16px" }}>
                    Здесь собираются только взаимные симпатии. Нужны хотя бы 2 совпадения, чтобы
                    разжечь огонь.
                  </p>
                  <Link to="/app" className="btn btn-primary">
                    Смотреть анкеты
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="campfire-container">
          <div
            className="panel campfire-scene"
            style={{ "--stage-h": `${stageHeight}px` } as CSSProperties}
          >
            <div className="campfire-orbit">
              {/* Центральный костёр */}
              <div className="campfire-center" role="img" aria-label="Анимированный костёр">
                <div className="campfire-glow" />
                <svg
                  className="campfire-svg"
                  viewBox="0 0 220 200"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  role="img"
                  aria-hidden="true"
                >
                  <defs>
                    <radialGradient id="cf-ground" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#ff9f38" stopOpacity="0.45" />
                      <stop offset="65%" stopColor="#a8475b" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="#a8475b" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="cf-outer" x1="50%" y1="100%" x2="50%" y2="0%">
                      <stop offset="0%" stopColor="#8c2638" />
                      <stop offset="45%" stopColor="#c94330" />
                      <stop offset="100%" stopColor="#f27a24" />
                    </linearGradient>
                    <linearGradient id="cf-mid" x1="50%" y1="100%" x2="50%" y2="0%">
                      <stop offset="0%" stopColor="#d95326" />
                      <stop offset="55%" stopColor="#f59b23" />
                      <stop offset="100%" stopColor="#ffd166" />
                    </linearGradient>
                    <linearGradient id="cf-inner" x1="50%" y1="100%" x2="50%" y2="0%">
                      <stop offset="0%" stopColor="#f2c46d" />
                      <stop offset="100%" stopColor="#fff7dc" />
                    </linearGradient>
                  </defs>

                  {/* Отсвет на земле */}
                  <ellipse cx="110" cy="158" rx="88" ry="26" fill="url(#cf-ground)" />

                  {/* Камни кострища (задний ряд) */}
                  <ellipse cx="64" cy="146" rx="12" ry="7" fill="#504642" />
                  <ellipse cx="86" cy="142" rx="10" ry="6" fill="#5f544f" />
                  <ellipse cx="134" cy="142" rx="11" ry="6.5" fill="#574d48" />
                  <ellipse cx="156" cy="147" rx="12" ry="7" fill="#463d39" />

                  {/* Угли */}
                  <ellipse
                    className="cf-embers"
                    cx="110"
                    cy="148"
                    rx="34"
                    ry="11"
                    fill="#a8475b"
                    opacity="0.65"
                  />
                  <circle cx="96" cy="150" r="3" fill="#ff9f38" opacity="0.85" />
                  <circle cx="112" cy="152" r="3.5" fill="#ff7b29" opacity="0.9" />
                  <circle cx="124" cy="149" r="2.5" fill="#ffd166" opacity="0.8" />

                  {/* Языки пламени */}
                  <g className="cf-flames">
                    {/* Задний левый язык */}
                    <path
                      className="cf-flame cf-flame-left"
                      d="M96 146C72 138 64 114 74 96C80 105 86 106 89 98C92 108 102 118 102 142Z"
                      fill="url(#cf-outer)"
                    />
                    {/* Задний правый язык */}
                    <path
                      className="cf-flame cf-flame-right"
                      d="M124 146C148 136 156 112 144 92C139 102 133 105 129 96C126 108 118 118 118 142Z"
                      fill="url(#cf-outer)"
                    />
                    {/* Основное пламя */}
                    <path
                      className="cf-flame cf-flame-main"
                      d="M110 148C82 144 74 116 86 92C90 83 96 76 100 66C104 75 108 77 110 60C118 74 126 84 132 100C140 120 132 144 110 148Z"
                      fill="url(#cf-outer)"
                    />
                    {/* Средний слой */}
                    <path
                      className="cf-flame cf-flame-mid"
                      d="M110 146C90 143 86 122 95 103C100 94 104 88 108 76C114 86 120 96 124 109C129 125 124 143 110 146Z"
                      fill="url(#cf-mid)"
                    />
                    {/* Внутреннее горячее ядро */}
                    <path
                      className="cf-flame cf-flame-core"
                      d="M110 145C99 143 97 128 103 115C106 109 108 103 110 96C114 104 117 111 118 119C121 130 118 143 110 145Z"
                      fill="url(#cf-inner)"
                    />
                  </g>

                  {/* Брёвна */}
                  <g className="cf-logs">
                    <rect
                      x="54"
                      y="138"
                      width="112"
                      height="15"
                      rx="7"
                      transform="rotate(14 110 145)"
                      fill="#5a3825"
                    />
                    <rect
                      x="56"
                      y="141"
                      width="108"
                      height="4"
                      rx="2"
                      transform="rotate(14 110 145)"
                      fill="#7c5036"
                      opacity="0.6"
                    />
                    <ellipse
                      cx="163"
                      cy="158"
                      rx="6"
                      ry="7.5"
                      transform="rotate(14 163 158)"
                      fill="#b98a5f"
                    />

                    <rect
                      x="54"
                      y="140"
                      width="112"
                      height="15"
                      rx="7"
                      transform="rotate(-14 110 147)"
                      fill="#492c1c"
                    />
                    <rect
                      x="56"
                      y="143"
                      width="108"
                      height="4"
                      rx="2"
                      transform="rotate(-14 110 147)"
                      fill="#6e452e"
                      opacity="0.55"
                    />
                    <ellipse
                      cx="57"
                      cy="160"
                      rx="6"
                      ry="7.5"
                      transform="rotate(-14 57 160)"
                      fill="#a8794f"
                    />

                    {/* Небольшое поперечное бревно впереди */}
                    <rect x="86" y="150" width="48" height="12" rx="6" fill="#3a2317" />
                  </g>

                  {/* Камни (передний ряд) */}
                  <ellipse cx="50" cy="162" rx="13" ry="7.5" fill="#635751" />
                  <ellipse cx="74" cy="169" rx="12" ry="7" fill="#4f4540" />
                  <ellipse cx="104" cy="172" rx="13" ry="6.5" fill="#6e615b" />
                  <ellipse cx="136" cy="170" rx="12" ry="7" fill="#524843" />
                  <ellipse cx="166" cy="163" rx="13" ry="7.5" fill="#5c514c" />

                  {/* Взлетающие искры */}
                  <g className="cf-sparks">
                    {SPARKS.map((s) => (
                      <circle
                        key={s.cls}
                        cx={s.cx}
                        cy={s.cy}
                        r={s.r}
                        fill="#ffd97d"
                        className={`cf-spark ${s.cls}`}
                      />
                    ))}
                  </g>
                </svg>

                <div className="campfire-caption">
                  <h2 className="h-small">Посиделки у костра</h2>
                  <p className="muted small">Выберите до 3 человек для сравнения</p>
                </div>
              </div>

              {/* Карточки вокруг костра */}
              <div className="campfire-ring">
                {matchedPeople.map((p, index) => {
                  const isSelected = selectedIds.includes(p.id);
                  const { x, y } = getOrbitPosition(index, matchedPeople.length);

                  return (
                    <article
                      key={p.id}
                      className={`panel campfire-seat ${isSelected ? "selected-fire" : ""}`}
                      style={
                        {
                          "--orbit-x": `${x}px`,
                          "--orbit-y": `${y}px`,
                        } as CSSProperties
                      }
                    >
                      <button
                        type="button"
                        className="campfire-seat-select"
                        aria-pressed={isSelected}
                        onClick={() => toggleSelect(p.id)}
                      >
                        <div className="campfire-seat-head">
                          <Avatar
                            person={{ name: p.name, color: p.color, photo: p.photo }}
                            size={44}
                          />
                          <div className="campfire-seat-meta">
                            <h3>
                              {p.name}, {p.age}
                            </h3>
                            <p className="muted small">{p.city}</p>
                          </div>
                        </div>

                        <div className="chips campfire-seat-chips">
                          {p.interests.slice(0, 2).map((interest) => (
                            <span key={interest} className="chip">
                              {interest}
                            </span>
                          ))}
                        </div>
                      </button>

                      <div className="campfire-seat-actions">
                        <span className={`badge ${isSelected ? "" : "muted"}`}>
                          {isSelected ? "Выбран" : "Выбрать"}
                        </span>
                        <Link to={`/app/messages?with=${p.id}`} className="btn btn-light">
                          <Icon name="chat" size={14} /> Чат
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>

          {selectedPeople.length > 0 && (
            <div className="panel spaced" style={{ background: "var(--tint)" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "16px",
                }}
              >
                <h3 className="h-small">Сравнение выбранных ({selectedPeople.length}/3)</h3>
                <button type="button" className="link" onClick={() => setSelectedIds([])}>
                  Сбросить выбор
                </button>
              </div>
              <div
                className="grid"
                style={{
                  gridTemplateColumns: `repeat(${selectedPeople.length}, minmax(220px, 1fr))`,
                }}
              >
                {selectedPeople.map((p) => (
                  <div key={p.id} className="panel" style={{ background: "#fff", margin: 0 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        marginBottom: "12px",
                      }}
                    >
                      <Avatar person={{ name: p.name, color: p.color, photo: p.photo }} size={48} />
                      <div>
                        <strong>
                          {p.name}, {p.age}
                        </strong>
                        <p className="muted small">{p.city}</p>
                      </div>
                    </div>
                    <p className="small">
                      <strong>Цель:</strong> {p.goal}
                    </p>
                    <p className="small">
                      <strong>Профессия:</strong> {p.job}
                    </p>
                    <div className="chips" style={{ marginTop: "8px" }}>
                      {p.interests.map((int) => (
                        <span
                          key={int}
                          className="chip"
                          style={{ fontSize: "11px", padding: "2px 8px" }}
                        >
                          {int}
                        </span>
                      ))}
                    </div>
                    <Link
                      to={`/app/messages?with=${p.id}`}
                      className="btn btn-light"
                      style={{ width: "100%", marginTop: "12px" }}
                    >
                      Написать
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
