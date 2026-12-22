import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icon";
import { useAppOutletContext } from "../components/Layout";
import {
  apiMessage,
  getBlindDate,
  leaveBlindDateQueue,
  photoSrc,
  rateBlindDate,
  reportBlindDate,
  sendBlindMessage,
  startBlindDate,
} from "../api";
import type { BlindDateState } from "../api";

const EMPTY: BlindDateState = { status: "none", date: null, messages: [] };
const REPORT_REASONS = ["Недопустимое поведение", "Спам или реклама", "Фейковый профиль", "Другое"];

function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

export function BlindDate() {
  const { refreshUnread } = useAppOutletContext();
  const [state, setState] = useState<BlindDateState>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [showRating, setShowRating] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [reasonDetails, setReasonDetails] = useState("");

  const load = useCallback(async () => {
    const next = await getBlindDate();
    setState(next);
    return next;
  }, []);

  useEffect(() => {
    let active = true;
    void load()
      .catch((error) => {
        if (active) setStatus(apiMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  useEffect(() => {
    if (state.status !== "waiting" && state.status !== "active") return;
    const timer = setInterval(() => {
      void load().catch(() => {});
    }, 4000);
    const onFocus = () => void load().catch(() => {});
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [state.status, load]);

  async function start() {
    setStatus("");
    setText("");
    setShowRating(false);
    setShowReport(false);
    try {
      setState(await startBlindDate());
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  async function cancelQueue() {
    try {
      await leaveBlindDateQueue();
      setState(EMPTY);
      setStatus("Поиск собеседника отменён");
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setStatus("");
    try {
      await sendBlindMessage(body);
      setText("");
      await load();
    } catch (error) {
      setStatus(apiMessage(error));
      await load().catch(() => {});
    }
  }

  async function rate(value: "like" | "end") {
    try {
      const next = await rateBlindDate(value);
      setState(next);
      setShowRating(false);
      if (next.status === "revealed") await refreshUnread();
      if (next.status === "revealed") setStatus("Свидание понравилось обоим — анкеты раскрыты!");
      else if (next.status === "closed") setStatus("Свидание завершено");
    } catch (error) {
      setStatus(apiMessage(error));
      await load().catch(() => {});
    }
  }

  async function report() {
    const finalReason = reason === "Другое" && reasonDetails.trim() ? reasonDetails.trim() : reason;
    try {
      setState(await reportBlindDate(finalReason));
      setShowReport(false);
      setReasonDetails("");
      setStatus("Жалоба отправлена, свидание завершено");
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  const partner = state.date?.partner ?? null;
  const inChat = state.status === "active" || state.status === "revealed";

  return (
    <div className="blind-date">
      <header className="blind-head">
        <div>
          <h1>Свидание вслепую</h1>
          <p className="muted small">
            Анонимный чат: имя, фото и анкета собеседника откроются только после взаимного
            «Понравилось».
          </p>
        </div>
        {state.status === "active" && (
          <div className="blind-head-actions">
            <button type="button" className="btn" onClick={() => setShowRating((v) => !v)}>
              Оценить свидание
            </button>
            <button
              type="button"
              className="btn btn-light"
              onClick={() => {
                setShowReport((v) => !v);
                setShowRating(false);
              }}
            >
              Завершить и пожаловаться
            </button>
          </div>
        )}
      </header>

      {status && (
        <p className="muted small" role="status">
          {status}
        </p>
      )}

      {showRating && state.status === "active" && (
        <section className="blind-panel" aria-label="Оценка свидания">
          <p>
            <strong>Оценить свидание</strong> — можно в любой момент, без ограничения по времени и
            числу сообщений.
          </p>
          <div className="blind-panel-actions">
            <button type="button" className="btn" onClick={() => void rate("like")}>
              Понравилось
            </button>
            <button type="button" className="btn btn-light" onClick={() => void rate("end")}>
              Завершить
            </button>
          </div>
        </section>
      )}

      {showReport && state.status === "active" && (
        <section className="blind-panel" aria-label="Жалоба на собеседника">
          <p>
            <strong>Завершить и пожаловаться</strong> — свидание будет закрыто, жалоба отправится на
            сервер.
          </p>
          <div className="blind-panel-actions">
            <label className="sr-only" htmlFor="blind-report-reason">
              Причина жалобы
            </label>
            <select
              id="blind-report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            >
              {REPORT_REASONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            {reason === "Другое" && (
              <input
                type="text"
                placeholder="Опишите причину"
                aria-label="Опишите причину жалобы"
                value={reasonDetails}
                onChange={(e) => setReasonDetails(e.target.value)}
              />
            )}
            <button type="button" className="btn" onClick={() => void report()}>
              Отправить жалобу
            </button>
            <button type="button" className="btn btn-light" onClick={() => setShowReport(false)}>
              Отмена
            </button>
          </div>
        </section>
      )}

      {loading ? (
        <div className="thread-empty">Загрузка…</div>
      ) : state.status === "waiting" ? (
        <div className="thread-empty blind-stage">
          <strong>Ищем подходящего собеседника…</strong>
          <span className="small muted">
            Учитывается поле «Кого ищу». Как только пара найдётся, чат откроется автоматически.
          </span>
          <button type="button" className="btn btn-light" onClick={() => void cancelQueue()}>
            Отменить поиск
          </button>
        </div>
      ) : !inChat ? (
        <div className="thread-empty blind-stage">
          <Icon name="mask" size={44} />
          <strong>
            {state.status === "reported"
              ? "Жалоба отправлена, свидание завершено"
              : state.status === "closed"
                ? "Свидание завершено"
                : "Анонимное знакомство без анкет и фото"}
          </strong>
          <span className="small muted">
            Начните свидание — поговорите с собеседником, а затем оцените его.
          </span>
          <button type="button" className="btn" onClick={() => void start()}>
            Начать свидание вслепую
          </button>
        </div>
      ) : (
        <section className="thread blind-thread" aria-label="Анонимный чат">
          <header className="thread-head">
            <Avatar
              person={{
                name: partner?.name ?? "Собеседник",
                color: "var(--avatar-3)",
                photo: partner ? (photoSrc(partner.photo_url) ?? undefined) : undefined,
              }}
              size={40}
            />
            <div>
              <strong>{partner ? `${partner.name}, ${partner.age}` : "Собеседник"}</strong>
              <p className="small muted">
                {partner
                  ? [partner.city, partner.zodiac].filter(Boolean).join(" · ")
                  : "Анонимный чат · анкеты скрыты до взаимной оценки"}
              </p>
            </div>
            {state.status === "revealed" && (
              <div className="blind-head-actions">
                {partner && (
                  <Link className="btn" to={`/app/messages?with=${partner.id}`}>
                    Перейти в чат
                  </Link>
                )}
                <button type="button" className="btn btn-light" onClick={() => void start()}>
                  Новое свидание
                </button>
              </div>
            )}
          </header>

          {partner && (partner.quote || partner.about) && (
            <div className="blind-reveal">
              {partner.quote && <strong>«{partner.quote}»</strong>}
              {partner.about && <p className="small muted">{partner.about}</p>}
              {partner.interests.length > 0 && (
                <div className="tags">
                  {partner.interests.map((interest) => (
                    <span key={interest} className="tag">
                      {interest}
                    </span>
                  ))}
                </div>
              )}
              <p className="small muted">Переписка перенесена в раздел «Сообщения»</p>
            </div>
          )}

          <div className="bubbles">
            {state.messages.map((message) => (
              <p
                key={message.id}
                className={
                  message.is_system ? "bubble bubble-system" : message.mine ? "bubble me" : "bubble"
                }
              >
                {message.body}{" "}
                {!message.is_system && (
                  <span className="small muted">{timeOf(message.created_at)}</span>
                )}
              </p>
            ))}
          </div>

          {state.status === "active" ? (
            <form className="composer" onSubmit={(e) => void send(e)}>
              <input
                type="text"
                placeholder="Напишите сообщение…"
                aria-label="Сообщение собеседнику"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button type="submit" className="btn" aria-label="Отправить">
                <Icon name="send" />
              </button>
            </form>
          ) : (
            <div className="composer blind-composer">
              <button type="button" className="btn" onClick={() => void start()}>
                Начать новое свидание
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
