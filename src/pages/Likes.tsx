import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Tile } from "../components/Tile";
import { Icon } from "../components/Icon";
import { useAppOutletContext } from "../components/Layout";
import { api, apiMessage, matchToPerson, post } from "../api";
import type { MatchListItem } from "../api";

export function Likes() {
  const { refreshUnread } = useAppOutletContext();
  const [matches, setMatches] = useState<MatchListItem[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setMatches(await api<MatchListItem[]>("/matches"));
  }, []);

  useEffect(() => {
    let active = true;
    load()
      .catch((error: unknown) => {
        if (active) setStatus(apiMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  function markSeen(matchId: number) {
    setMatches((current) =>
      current.map((match) => (match.id === matchId ? { ...match, is_new: false } : match)),
    );
    void post(`/matches/${matchId}/seen`)
      .then(() => refreshUnread())
      .catch(() => {});
  }

  const fresh = matches.filter((match) => match.is_new);

  return (
    <div style={{ position: "relative", minHeight: "100%" }}>
      <header className="page-head">
        <div>
          <h1>Симпатии</h1>
          <p className="muted">Люди со взаимной симпатией</p>
        </div>
        <Link to="/app/campfire" className="btn btn-light">
          <Icon name="fire" size={18} /> У костра
        </Link>
      </header>

      <p className="toast" role="status">
        {status}
      </p>

      {loading ? (
        <p className="muted">Загружаем симпатии…</p>
      ) : matches.length === 0 ? (
        <div className="panel empty">
          <h2>Пока нет взаимных симпатий</h2>
          <p className="muted">
            Ставьте лайки в разделе «Знакомства» — здесь появятся люди, которым вы тоже понравились.
          </p>
          <Link to="/app" className="btn">
            Перейти к знакомствам
          </Link>
        </div>
      ) : (
        <div style={{ display: "contents" }}>
          {fresh.length > 0 && (
            <section className="panel" aria-labelledby="new-title">
              <h2 id="new-title" className="h-small">
                Новые совпадения <span className="count">{fresh.length}</span>
              </h2>
              <ul className="matches">
                {fresh.map((match) => (
                  <li key={match.id}>
                    <Link
                      to={`/app/messages?with=${match.user.id}`}
                      className="match"
                      onClick={() => markSeen(match.id)}
                    >
                      <Avatar
                        person={{
                          name: match.user.name,
                          color: "var(--avatar-2)",
                          photo: match.user.photo_url ?? undefined,
                        }}
                        size={64}
                      />
                      {match.user.name}
                      <span className="muted small">Новое</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <h2 className="h-small spaced">Все симпатии</h2>
          <div className="grid">
            {matches.map((match, index) => (
              <Tile key={match.id} person={matchToPerson(match, index)}>
                <p className="small accent-text">
                  {match.is_new ? "У вас взаимная симпатия" : "Вы понравились друг другу"}
                </p>
                <Link
                  to={`/app/messages?with=${match.user.id}`}
                  className="btn btn-light"
                  onClick={() => markSeen(match.id)}
                >
                  <Icon name="chat" size={18} /> Написать
                </Link>
              </Tile>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
