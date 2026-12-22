import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icon";
import { useAppOutletContext } from "../components/Layout";
import { api, apiMessage, markMessagesRead, post } from "../api";
import type {
  ArrowResponse,
  ArrowView,
  ChatMessage,
  CupidOverview,
  MatchListItem,
  Me,
} from "../api";

function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

function avatarFor(name: string, photo: string | null) {
  return { name, color: "var(--avatar-2)", photo: photo ?? undefined };
}

export function Messages() {
  const [params, setParams] = useSearchParams();
  const { refreshUnread } = useAppOutletContext();
  const [me, setMe] = useState<Me | null>(null);
  const [matches, setMatches] = useState<MatchListItem[]>([]);
  const [byMatch, setByMatch] = useState<Record<number, ChatMessage[]>>({});
  const [incoming, setIncoming] = useState<ArrowView[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const activeIdRef = useRef<number | null>(null);
  const [search, setSearch] = useState("");
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(async (): Promise<number | null> => {
    const [profile, list, cupid] = await Promise.all([
      api<Me>("/me"),
      api<MatchListItem[]>("/matches"),
      api<CupidOverview>("/cupid"),
    ]);
    const histories = await Promise.all(
      list.map(
        async (match) =>
          [match.id, await api<ChatMessage[]>(`/matches/${match.id}/messages`)] as const,
      ),
    );
    const map: Record<number, ChatMessage[]> = {};
    for (const [id, messages] of histories) map[id] = messages;

    const nextActive =
      activeIdRef.current !== null && list.some((m) => m.id === activeIdRef.current)
        ? activeIdRef.current
        : null;
    activeIdRef.current = nextActive;
    setMe(profile);
    setMatches(list);
    setIncoming(cupid.incoming);
    setByMatch(map);
    setActiveId(nextActive);
    return nextActive;
  }, []);

  const markRead = useCallback(
    async (matchId: number) => {
      try {
        await markMessagesRead(matchId);
        setMatches((current) =>
          current.map((m) => (m.id === matchId ? { ...m, unread_count: 0 } : m)),
        );
        await refreshUnread();
      } catch (error) {
        setStatus(apiMessage(error));
      }
    },
    [refreshUnread],
  );

  useEffect(() => {
    let cancelled = false;
    let busy = false;
    const tick = async () => {
      if (busy) return;
      busy = true;
      try {
        const current = await load();
        if (!cancelled && current !== null) await markRead(current);
      } catch (error) {
        if (!cancelled) setStatus(apiMessage(error));
      } finally {
        busy = false;
      }
    };
    void tick();
    const timer = setInterval(() => void tick(), 6000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [load, markRead]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || activeIdRef.current === null) return;
      activeIdRef.current = null;
      setActiveId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const wanted = Number(params.get("with"));
    if (!wanted) return;
    const found = matches.find((m) => m.user.id === wanted);
    if (found) {
      activeIdRef.current = found.id;
      setActiveId(found.id);
      setParams({}, { replace: true });
      void markRead(found.id);
    }
  }, [matches, params, setParams, markRead]);

  const active = matches.find((m) => m.id === activeId);
  const messages = activeId === null ? [] : (byMatch[activeId] ?? []);
  const query = search.trim().toLowerCase();
  const visible = matches.filter(
    (m) =>
      !query ||
      m.user.name.toLowerCase().includes(query) ||
      (m.last_message?.body.toLowerCase().includes(query) ?? false) ||
      (byMatch[m.id] ?? []).some((msg) => msg.body.toLowerCase().includes(query)),
  );

  async function answerRequest(id: number, accept: boolean) {
    try {
      const result = await post<ArrowResponse>(`/cupid/${id}/${accept ? "accept" : "decline"}`);
      setIncoming((current) => current.filter((arrow) => arrow.id !== id));
      if (accept && result.match) {
        activeIdRef.current = result.match.id;
        await load();
        await markRead(result.match.id);
        setActiveId(result.match.id);
      }
      setStatus(accept ? "Заявка принята — чат открыт" : "Заявка отклонена");
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = text.trim();
    if (!body || activeId === null) return;
    try {
      const message = await post<ChatMessage>(`/matches/${activeId}/messages`, { body });
      setByMatch((current) => ({
        ...current,
        [activeId]: [...(current[activeId] ?? []), message],
      }));
      setMatches((current) =>
        current.map((m) =>
          m.id === activeId
            ? {
                ...m,
                last_message: {
                  id: message.id,
                  sender_id: message.sender_id,
                  body: message.body,
                  is_system: message.is_system,
                  created_at: message.created_at,
                },
              }
            : m,
        ),
      );
      setText("");
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  return (
    <div className="chat-layout">
      <section className="dialogs" aria-label="Диалоги">
        <h1>Сообщения</h1>
        <input
          type="search"
          placeholder="Поиск по сообщениям"
          aria-label="Поиск по сообщениям"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {status && (
          <p className="muted small center" role="status">
            {status}
          </p>
        )}
        {incoming.length > 0 && (
          <section className="cupid-inbox" aria-label="Входящие Стрелы Купидона">
            <h2 className="h-small">Стрелы Купидона</h2>
            {incoming.map((arrow) => (
              <article key={arrow.id} className="cupid-request">
                <Avatar person={avatarFor(arrow.from.name, arrow.from.photo_url)} size={40} />
                <div className="dialog-text">
                  <strong>{arrow.from.name}</strong>
                  <span className="small muted">{arrow.body}</span>
                  <div className="cupid-actions">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void answerRequest(arrow.id, true)}
                    >
                      Принять
                    </button>
                    <button
                      type="button"
                      className="btn btn-light"
                      onClick={() => void answerRequest(arrow.id, false)}
                    >
                      Отклонить
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}

        <ul>
          {visible.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className="dialog"
                aria-current={m.id === activeId}
                onClick={() => {
                  activeIdRef.current = m.id;
                  setActiveId(m.id);
                  void markRead(m.id);
                }}
              >
                <Avatar person={avatarFor(m.user.name, m.user.photo_url)} size={48} />
                <span className="dialog-text">
                  <strong>{m.user.name}</strong>
                  <span className="small muted clip">
                    {m.last_message?.body ?? "Начните общение"}
                  </span>
                </span>
                <span className="dialog-meta small muted">
                  {m.last_message ? timeOf(m.last_message.created_at) : ""}
                  {m.unread_count > 0 && (
                    <>
                      <span className="badge" aria-hidden="true">
                        {m.unread_count > 99 ? "99+" : m.unread_count}
                      </span>
                      <span className="sr-only">
                        {`Непрочитанных сообщений: ${m.unread_count}`}
                      </span>
                    </>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {visible.length === 0 && <p className="muted small center">Диалогов не найдено</p>}
      </section>

      <section className="thread" aria-label={active ? `Диалог с ${active.user.name}` : "Диалог"}>
        {active ? (
          <>
            <header className="thread-head">
              <Avatar person={avatarFor(active.user.name, active.user.photo_url)} size={40} />
              <div>
                <strong>{active.user.name}</strong>
                <p className="small muted">{active.user.online ? "сейчас онлайн" : "не в сети"}</p>
              </div>
            </header>

            <div className="bubbles">
              <div className="intro">
                <Avatar person={avatarFor(active.user.name, active.user.photo_url)} size={56} />
                <strong>Начните общение</strong>
                <span className="small muted">Ваши сообщения видны только вам двоим</span>
              </div>
              {messages.map((message) => (
                <p
                  key={message.id}
                  className={message.sender_id === me?.id ? "bubble me" : "bubble"}
                >
                  {message.body} <span className="small muted">{timeOf(message.created_at)}</span>
                </p>
              ))}
            </div>

            <form className="composer" onSubmit={(e) => void send(e)}>
              <input
                type="text"
                placeholder="Напишите сообщение…"
                aria-label="Сообщение"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button type="submit" className="btn" aria-label="Отправить">
                <Icon name="send" />
              </button>
            </form>
          </>
        ) : (
          <div className="thread-empty">Выберите чат для начала общения</div>
        )}
      </section>
    </div>
  );
}
