import { useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icon";
import { people, firstChats } from "../data";
import type { Chat, Message, Person } from "../data";

const now = () =>
  new Date().toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });

function byId(id: number): Person | undefined {
  return people.find((p) => p.id === id);
}

export function Messages() {
  const [params, setParams] = useSearchParams();
  const [chats, setChats] = useState<Chat[]>(firstChats);
  const [search, setSearch] = useState("");
  const [text, setText] = useState("");

  // A link from "Симпатии" opens the chat with ?with=<id>
  const wanted = Number(params.get("with"));
  const activeId = byId(wanted) ? wanted : (chats[0]?.id ?? people[0].id);
  const active: Chat = chats.find((c) => c.id === activeId) ?? {
    id: activeId,
    unread: 0,
    messages: [],
  };
  const person = byId(activeId) ?? people[0];

  // Spec: search runs over the whole conversation text, not just the last message.
  const visible = chats.filter((c) => {
    const name = (byId(c.id)?.name ?? "").toLowerCase();
    const body = c.messages
      .map((m) => m.text)
      .join(" ")
      .toLowerCase();
    const query = search.trim().toLowerCase();
    return !query || name.includes(query) || body.includes(query);
  });

  function open(id: number) {
    setParams({ with: String(id) });
    setChats(chats.map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
  }

  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const message = text.trim();
    if (!message) return;

    const item: Message = { from: "me", text: message, time: now() };
    const exists = chats.some((c) => c.id === activeId);

    setChats(
      exists
        ? chats.map((c) =>
            c.id === activeId ? { ...c, messages: [...c.messages, item] } : c,
          )
        : [{ id: activeId, unread: 0, messages: [item] }, ...chats],
    );
    setText("");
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
        <ul>
          {visible.map((c) => {
            const p = byId(c.id) ?? people[0];
            const last = c.messages.at(-1);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  className="dialog"
                  aria-current={c.id === activeId}
                  onClick={() => open(c.id)}
                >
                  <Avatar person={p} size={48} />
                  <span className="dialog-text">
                    <strong>{p.name}</strong>
                    <span className="small muted clip">{last?.text}</span>
                  </span>
                  <span className="dialog-meta small muted">
                    {last?.time}
                    {c.unread > 0 && (
                      <span
                        className="badge"
                        aria-label={`непрочитанных: ${c.unread}`}
                      >
                        {c.unread}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="muted small center">
          {visible.length ? "Это все диалоги" : "Диалогов не найдено"}
        </p>
      </section>

      <section className="thread" aria-label={`Диалог с ${person.name}`}>
        <header className="thread-head">
          <Avatar person={person} size={40} />
          <div>
            <strong>{person.name}</strong>
            <p className="small muted">
              {person.online ? "сейчас онлайн" : "не в сети"}
            </p>
          </div>
        </header>

        <div className="bubbles">
          <div className="intro">
            <Avatar person={person} size={56} />
            <strong>У вас взаимная симпатия!</strong>
            <span className="small muted">Начните общение прямо сейчас</span>
          </div>
          {active.messages.map((m, i) => (
            <p key={i} className={m.from === "me" ? "bubble me" : "bubble"}>
              {m.text} <span className="small muted">{m.time}</span>
            </p>
          ))}
        </div>

        <form className="composer" onSubmit={send}>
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
      </section>
    </div>
  );
}

