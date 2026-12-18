import { useState } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icon";
import { people } from "../data";

export function Campfire() {
  const matchedPeople = people.filter((p) => p.liked);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const toggleSelect = (id: number) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      if (selectedIds.length >= 3) {
        setSelectedIds([...selectedIds.slice(1), id]);
      } else {
        setSelectedIds([...selectedIds, id]);
      }
    }
  };

  const selectedPeople = matchedPeople.filter((p) => selectedIds.includes(p.id));

  return (
    <>
      <header className="page-head">
        <div>
          <h1>У костра</h1>
          <p className="muted">Пространство взаимных симпатий и уютных бесед</p>
        </div>
      </header>

      {matchedPeople.length < 2 ? (
        <div className="panel empty">
          <h2>У костра пока тихо</h2>
          <p className="muted">
            Здесь собираются только взаимные симпатии. Поставьте лайки в разделе «Знакомства», чтобы здесь появились собеседники.
          </p>
          <Link to="/app" className="btn">
            Перейти к знакомствам
          </Link>
        </div>
      ) : (
        <div className="campfire-container">
          <div className="panel campfire-scene center pad">
            <div className="campfire-flame-wrapper">
              <div className="campfire-glow" />
              <div className="campfire-svg-box" aria-label="Анимированный костёр">
                <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="campfire-icon-anim">
                  <path d="M12 2c0 4-4 7-4 11a4 4 0 0 0 8 0c0-4-4-7-4-11z" fill="#f2d9a6" />
                  <path d="M12 14c0 2-1 3-2 4a2 2 0 0 0 3.5 1.5c1-.8 1.5-2 1.5-3.5" fill="#a8475b" />
                </svg>
              </div>
            </div>
            <h2 className="h-small spaced">Посиделки у костра</h2>
            <p className="muted small">Нажмите на карточку человека (до 3 человек), чтобы сравнить ваши интересы и анкеты</p>
          </div>

          <div className="grid spaced">
            {matchedPeople.map((p) => {
              const isSelected = selectedIds.includes(p.id);
              return (
                <div key={p.id} className={`panel tile campfire-card ${isSelected ? "selected-fire" : ""}`} onClick={() => toggleSelect(p.id)} style={{ cursor: "pointer" }}>
                  <div className="tile-photo" style={{ background: p.color }}>
                    {p.photo ? <img src={p.photo} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : p.name[0]}
                  </div>
                  <div className="tile-body" style={{ width: "100%" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                      <h3>{p.name}, {p.age}</h3>
                      <span className={`badge ${isSelected ? "" : "muted"}`}>{isSelected ? "Выбран" : "Выбрать"}</span>
                    </div>
                    <p className="muted small">{p.city} • {p.job}</p>
                    <div className="chips" style={{ marginTop: "6px" }}>
                      {p.interests.slice(0, 2).map((interest) => (
                        <span key={interest} className="chip">{interest}</span>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: "8px", marginTop: "auto", paddingTop: "8px" }}>
                      <Link to={`/app/messages?with=${p.id}`} className="btn btn-light" onClick={(e) => e.stopPropagation()}>
                        <Icon name="chat" size={16} /> Написать
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {selectedPeople.length > 0 && (
            <div className="panel spaced" style={{ background: "var(--tint)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                <h3 className="h-small">Сравнение выбранных ({selectedPeople.length}/3)</h3>
                <button className="link" onClick={() => setSelectedIds([])}>Сбросить выбор</button>
              </div>
              <div className="grid" style={{ gridTemplateColumns: `repeat(${selectedPeople.length}, minmax(220px, 1fr))` }}>
                {selectedPeople.map((p) => (
                  <div key={p.id} className="panel" style={{ background: "#fff", margin: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
                      <Avatar person={{ name: p.name, color: p.color, photo: p.photo }} size={48} />
                      <div>
                        <strong>{p.name}, {p.age}</strong>
                        <p className="muted small">{p.city}</p>
                      </div>
                    </div>
                    <p className="small"><strong>Цель:</strong> {p.goal}</p>
                    <p className="small"><strong>Профессия:</strong> {p.job}</p>
                    <div className="chips" style={{ marginTop: "8px" }}>
                      {p.interests.map((int) => (
                        <span key={int} className="chip" style={{ fontSize: "11px", padding: "2px 8px" }}>{int}</span>
                      ))}
                    </div>
                    <Link to={`/app/messages?with=${p.id}`} className="btn btn-light" style={{ width: "100%", marginTop: "12px" }}>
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
