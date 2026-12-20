import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Tile } from "../components/Tile";
import { Icon } from "../components/Icon";
import { api, type MatchListItem } from "../api";

export function Likes() {
  const [matches, setMatches] = useState<MatchListItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMatches = useCallback(async () => {
    try {
      const data = await api<MatchListItem[]>("/matches");
      setMatches(data);
    } catch {
      setMatches([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const fresh = matches.filter((m) => !m.last_message || m.last_message.is_system);

  if (loading) {
    return (
      <div className="panel">
        <p className="muted">Загрузка симпатий...</p>
      </div>
    );
  }

  return (
    <div style={{ position: "relative", minHeight: "100%" }}>
      <header className="page-head">
        <div>
          <h1>Симпатии</h1>
          <p className="muted">Люди со взаимной симпатией</p>
        </div>
      </header>

      {matches.length === 0 ? (
        <div
          className="panel"
          style={{
            position: "relative",
            textAlign: "center",
            padding: "4rem 1.5rem",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "360px",
          }}
        >
          {/* Полупрозрачное красивое большое сердечко на фоне */}
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              opacity: 0.08,
              pointerEvents: "none",
              zIndex: 0,
              color: "var(--accent)",
            }}
          >
            <svg
              width="220"
              height="220"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </div>

          <div style={{ position: "relative", zIndex: 1 }}>
            <p className="muted" style={{ marginBottom: "1.25rem", fontSize: "16px" }}>
              У вас пока нет взаимных симпатий.
            </p>
            <Link to="/app" className="btn btn-primary big">
              Смотреть анкеты
            </Link>
          </div>
        </div>
      ) : (
        <>
          {fresh.length > 0 && (
            <section className="panel" aria-labelledby="new-title">
              <h2 id="new-title" className="h-small">
                Новые совпадения <span className="count">{fresh.length}</span>
              </h2>
              <ul className="matches">
                {fresh.map((m) => (
                  <li key={m.id}>
                    <Link to={`/app/messages?with=${m.user.id}`} className="match">
                      <Avatar
                        person={{
                          name: m.user.name,
                          color: "#f2c9d2",
                          photo: m.user.photo_url ?? undefined,
                        }}
                        size={64}
                      />
                      {m.user.name}
                      <span className="muted small">Новое</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <h2 className="h-small spaced">Все симпатии</h2>
          <div className="grid">
            {matches.map((m) => (
              <Tile
                key={m.id}
                person={{
                  id: m.user.id,
                  name: m.user.name,
                  age: 25,
                  city: "",
                  job: "",
                  distance: 0,
                  online: m.user.online,
                  zodiac: "",
                  quote: "",
                  interests: [],
                  photo: m.user.photo_url ?? undefined,
                  gender: "Женщины",
                  goal: "",
                  liked: true,
                  isNew: !m.last_message || m.last_message.is_system,
                  color: "#f2c9d2",
                }}
              >
                <p className="small accent-text">Вы понравились друг другу</p>
                <Link to={`/app/messages?with=${m.user.id}`} className="btn btn-light">
                  <Icon name="chat" size={18} /> Написать
                </Link>
              </Tile>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
