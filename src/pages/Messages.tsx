import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icon";
import { ReportDialog } from "../components/ReportDialog";
import { useAppOutletContext } from "../components/Layout";
import {
  ApiError,
  acceptArrow,
  api,
  apiMessage,
  blockUser,
  declineArrow,
  getCupid,
  listMatches,
  listMessages,
  markMessagesRead,
  post,
  sendReport,
} from "../api";
import type { ArrowView, ChatMessage, MatchListItem, Me } from "../api";

const PAGE_SIZE = 50;

function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

function avatarFor(name: string, photo: string | null) {
  return { name, color: "var(--avatar-2)", photo: photo ?? undefined };
}

function mergeMessages(current: ChatMessage[], latest: ChatMessage[]): ChatMessage[] {
  if (current.length === 0) return latest;
  const byId = new Map<number, ChatMessage>();
  for (const message of current) byId.set(message.id, message);
  for (const message of latest) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

export function Messages() {
  const [params, setParams] = useSearchParams();
  const { refreshUnread } = useAppOutletContext();
  const [me, setMe] = useState<Me | null>(null);
  const [matches, setMatches] = useState<MatchListItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [arrows, setArrows] = useState<ArrowView[]>([]);

  const [activeId, setActiveId] = useState<number | null>(null);
  const activeIdRef = useRef<number | null>(null);
  const queryRef = useRef("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  queryRef.current = query;

  const applyMatches = useCallback((list: MatchListItem[]) => {
    setMatches(list);
    const nextActive =
      activeIdRef.current !== null && list.some((m) => m.id === activeIdRef.current)
        ? activeIdRef.current
        : null;
    if (nextActive !== activeIdRef.current) {
      activeIdRef.current = nextActive;
      setActiveId(nextActive);
    }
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

  // Список диалогов и входящие стрелы: опрос сервера и поиск по переписке на сервере.
  useEffect(() => {
    let cancelled = false;
    let busy = false;
    // Поиск перезапрашивает список диалогов на сервере (по имени и тексту переписки).
    const tick = async () => {
      if (busy) return;
      busy = true;
      try {
        const searchQuery = queryRef.current || undefined;
        const [profile, list, cupid] = await Promise.all([
          api<Me>("/me"),
          listMatches(searchQuery),
          getCupid(),
        ]);
        if (cancelled) return;
        setMe(profile);
        setArrows(cupid.incoming);
        applyMatches(list);

        const current = activeIdRef.current;
        const activeItem = current === null ? undefined : list.find((m) => m.id === current);
        if (current !== null && activeItem) {
          if (activeItem.unread_count > 0) await markRead(current);
          const latest = await listMessages(current, {
            limit: PAGE_SIZE,
            search: searchQuery,
          });
          if (!cancelled) {
            setMessages((previous) =>
              searchQuery ? latest : mergeMessages(previous, latest),
            );
          }
        }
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
  }, [applyMatches, markRead]);

  // Поиск перезапрашивает список диалогов на сервере (по имени и тексту переписки).
  useEffect(() => {
    let cancelled = false;
    listMatches(query || undefined)
      .then((list) => {
        if (!cancelled) applyMatches(list);
      })
      .catch((error) => {
        if (!cancelled) setStatus(apiMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [query, applyMatches]);

  // История открытого диалога загружается лениво: только активный чат и последние PAGE_SIZE сообщений.
  useEffect(() => {
    if (activeId === null) {
      setMessages([]);
      setHasMore(false);
      return;
    }
    let cancelled = false;
    setMessages([]);
    setHasMore(false);
    listMessages(activeId, { limit: PAGE_SIZE, search: query || undefined })
      .then((page) => {
        if (cancelled) return;
        setMessages(page);
        setHasMore(page.length === PAGE_SIZE);
      })
      .catch((error) => {
        if (!cancelled) setStatus(apiMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [activeId, query]);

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

  async function loadOlder() {
    if (activeId === null || messages.length === 0) return;
    setLoadingOlder(true);
    try {
      const oldest = messages[0]?.id;
      if (oldest === undefined) return;
      const page = await listMessages(activeId, {
        limit: PAGE_SIZE,
        before: oldest,
        search: query || undefined,
      });
      setMessages((current) => [...page, ...current]);
      setHasMore(page.length === PAGE_SIZE);
    } catch (error) {
      setStatus(apiMessage(error));
    } finally {
      setLoadingOlder(false);
    }
  }

  async function respondToArrow(arrow: ArrowView, accept: boolean) {
    setStatus("");
    try {
      const result = accept ? await acceptArrow(arrow.id) : await declineArrow(arrow.id);
      setArrows((current) => current.filter((a) => a.id !== arrow.id));
      if (accept) {
        setStatus(
          result.match
            ? `Стрела от ${arrow.from.name} принята — диалог открыт`
            : `Стрела от ${arrow.from.name} принята`,
        );
        const list = await listMatches(queryRef.current || undefined);
        applyMatches(list);
        await refreshUnread();
      } else {
        setStatus(`Стрела от ${arrow.from.name} отклонена`);
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === "ALREADY_ANSWERED") {
          setArrows((current) => current.filter((a) => a.id !== arrow.id));
          setStatus("На эту заявку уже дан ответ");
          return;
        }
        if (error.code === "NOT_FOUND") {
          setArrows((current) => current.filter((a) => a.id !== arrow.id));
          setStatus("Заявка не найдена");
          return;
        }
      }
      setStatus(apiMessage(error));
    }
  }

  async function blockActive() {
    if (!active) return;
    setMenuOpen(false);
    try {
      await blockUser(active.user.id);
      setStatus(`Пользователь ${active.user.name} заблокирован`);
      const list = await listMatches(queryRef.current || undefined);
      applyMatches(list);
      await refreshUnread();
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  async function submitReport(reason: string) {
    if (!active) return;
    await sendReport(active.user.id, reason, "chat");
    setReportOpen(false);
    setStatus("Жалоба отправлена");
  }

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = text.trim();
    if (!body || activeId === null) return;
    try {
      const message = await post<ChatMessage>(`/matches/${activeId}/messages`, { body });
      setMessages((current) => mergeMessages(current, [message]));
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
        {arrows.length > 0 && (
          <section className="arrow-inbox" aria-label="Входящие Стрелы Купидона">
            <h2>Входящие Стрелы Купидона</h2>
            <ul>
              {arrows.map((arrow) => (
                <li key={arrow.id}>
                  <Avatar person={avatarFor(arrow.from.name, arrow.from.photo_url)} size={40} />
                  <div className="arrow-inbox-text">
                    <strong>{arrow.from.name}</strong>
                    <p className="small">{arrow.body}</p>
                    <div className="arrow-inbox-actions">
                      <button
                        type="button"
                        className="btn"
                        onClick={() => void respondToArrow(arrow, true)}
                      >
                        Принять
                      </button>
                      <button
                        type="button"
                        className="btn btn-light"
                        onClick={() => void respondToArrow(arrow, false)}
                      >
                        Отклонить
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        <ul>
          {matches.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className="dialog"
                aria-current={m.id === activeId}
                onClick={() => {
                  activeIdRef.current = m.id;
                  setActiveId(m.id);
                  setMenuOpen(false);
                  setReportOpen(false);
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
        {matches.length === 0 && <p className="muted small center">Диалогов не найдено</p>}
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
              <div className="thread-menu">
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Действия с диалогом"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((value) => !value)}
                >
                  <span aria-hidden="true">⋯</span>
                </button>
                {menuOpen && (
                  <div className="menu" role="menu" aria-label="Действия с диалогом">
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
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void blockActive()}
                    >
                      Заблокировать
                    </button>
                  </div>
                )}
              </div>
            </header>

            <div className="bubbles">
              {hasMore && (
                <button
                  type="button"
                  className="btn btn-light load-older"
                  disabled={loadingOlder}
                  onClick={() => void loadOlder()}
                >
                  {loadingOlder ? "Загрузка…" : "Показать более ранние сообщения"}
                </button>
              )}
              {messages.length === 0 && (
                <div className="intro">
                  <Avatar person={avatarFor(active.user.name, active.user.photo_url)} size={56} />
                  <strong>{query ? "Сообщений по запросу не найдено" : "Начните общение"}</strong>
                  <span className="small muted">Ваши сообщения видны только вам двоим</span>
                </div>
              )}
              {messages.map((message) => (
                <p
                  key={message.id}
                  className={
                    message.is_system
                      ? "bubble bubble-system"
                      : message.sender_id === me?.id
                        ? "bubble me"
                        : "bubble"
                  }
                >
                  {message.body}{" "}
                  {!message.is_system && (
                    <span className="small muted">{timeOf(message.created_at)}</span>
                  )}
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

            {reportOpen && (
              <ReportDialog
                title={`Пожаловаться на ${active.user.name}`}
                onCancel={() => setReportOpen(false)}
                onSubmit={submitReport}
              />
            )}
          </>
        ) : (
          <div className="thread-empty">Выберите чат для начала общения</div>
        )}
      </section>
    </div>
  );
}
