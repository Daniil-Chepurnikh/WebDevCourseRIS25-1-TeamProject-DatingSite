import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Messages } from "./Messages";
import type { ArrowView, ChatMessage, MatchListItem, Me } from "../api";
import { bodyOf, buildMe, fail, ok, stubFetch } from "../test/helpers";

function matchItem(overrides: Partial<MatchListItem> = {}): MatchListItem {
  return {
    id: 101,
    created_at: "2026-01-01T09:00:00.000Z",
    user: {
      id: 11,
      name: "Юлия",
      photo_url: null,
      online: true,
      last_seen_at: "2026-01-01T09:00:00.000Z",
    },
    last_message: {
      id: 3,
      sender_id: 11,
      body: "Смотрела недавно кино",
      is_system: false,
      created_at: "2026-01-01T12:40:00.000Z",
    },
    ...overrides,
  };
}

const olegMatch = matchItem({
  id: 102,
  user: {
    id: 12,
    name: "Олег",
    photo_url: "/oleg.jpg",
    online: false,
    last_seen_at: "2026-01-01T09:00:00.000Z",
  },
  last_message: null,
});

const marinaMatch = matchItem({
  id: 201,
  user: {
    id: 13,
    name: "Марина",
    photo_url: null,
    online: true,
    last_seen_at: "2026-01-01T09:00:00.000Z",
  },
  last_message: null,
});

function chatMessage(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 1,
    match_id: 101,
    sender_id: 11,
    body: "Привет! У нас совпали интересы",
    is_system: false,
    created_at: "2026-01-01T10:00:00.000Z",
    ...overrides,
  };
}

const arrow: ArrowView = {
  id: 7,
  body: "Понравился ваш профиль",
  status: "pending",
  created_at: "2026-01-01T08:00:00.000Z",
  from: { id: 13, name: "Марина", photo_url: null, city: "Казань" },
};

interface MessagesOpts {
  me?: Me;
  matches?: MatchListItem[];
  histories?: Record<number, ChatMessage[]>;
  incoming?: ArrowView[];
  onSend?: (matchId: number, body: string) => Response;
  onAccept?: () => Response;
  onDecline?: () => Response;
  loadFails?: boolean;
}

function stubMessagesApi(opts: MessagesOpts = {}) {
  const matches = opts.matches ?? [matchItem(), olegMatch];
  const histories: Record<number, ChatMessage[]> = opts.histories ?? {
    101: [
      chatMessage(),
      chatMessage({ id: 2, sender_id: 1, body: "Привет! Да, кино и театр" }),
      chatMessage({ id: 3, body: "Смотрела недавно кино" }),
    ],
    102: [chatMessage({ id: 4, match_id: 102, sender_id: 12, body: "Тогда договорились" })],
  };
  let accepted = false;
  let arrowAnswered = false;
  const incomingNow = () => (arrowAnswered ? [] : (opts.incoming ?? [arrow]));
  return stubFetch([
    [
      "/messages",
      (url: string, init?: RequestInit) => {
        const matchId = Number(/\/matches\/(\d+)\/messages/.exec(url)?.[1] ?? 0);
        if (init?.method === "POST") {
          const body = (JSON.parse(String(init.body ?? "{}")) as { body?: string }).body ?? "";
          return opts.onSend
            ? opts.onSend(matchId, body)
            : ok(
                chatMessage({
                  id: 99,
                  match_id: matchId,
                  sender_id: 1,
                  body,
                  created_at: "2026-01-01T15:00:00.000Z",
                }),
              );
        }
        return ok(histories[matchId] ?? []);
      },
    ],
    [
      "/cupid/",
      (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") return ok({ limit: 3, remaining: 3, incoming: incomingNow() });
        if (_url.includes("/accept")) {
          const result = opts.onAccept
            ? opts.onAccept()
            : ok({ status: "accepted", match: { id: 201 } });
          if (result.ok) {
            accepted = true;
            arrowAnswered = true;
          }
          return result;
        }
        const result = opts.onDecline ? opts.onDecline() : ok({ status: "declined", match: null });
        if (result.ok) arrowAnswered = true;
        return result;
      },
    ],
    ["/cupid", () => ok({ limit: 3, remaining: 3, incoming: incomingNow() })],
    ["/matches", () => ok(accepted ? [...matches, marinaMatch] : matches)],
    [
      "/me",
      opts.loadFails
        ? fail(500, "INTERNAL", "Не удалось загрузить сообщения")
        : ok(opts.me ?? buildMe()),
    ],
  ]);
}

function renderMessages(entry = "/messages") {
  return render(
    <MemoryRouter
      initialEntries={[entry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Messages />
    </MemoryRouter>,
  );
}

function dialogButton(name: string): HTMLElement {
  const button = screen
    .getAllByRole("button")
    .find((b) => b.classList.contains("dialog") && b.textContent?.includes(name));
  if (!button) throw new Error(`dialog button for ${name} not found`);
  return button;
}

describe("Messages", () => {
  it("loads dialogs, histories and the first thread", async () => {
    stubMessagesApi();
    renderMessages();

    expect(await screen.findByRole("heading", { level: 1, name: "Сообщения" })).toBeInTheDocument();
    expect(dialogButton("Юлия")).toBeInTheDocument();
    expect(dialogButton("Олег")).toBeInTheDocument();
    // last message preview and the same text as a bubble in the thread
    expect(screen.getAllByText("Смотрела недавно кино")).toHaveLength(2);
    expect(screen.getAllByText("Начните общение").length).toBeGreaterThan(0);

    // first match is active by default
    expect(dialogButton("Юлия")).toHaveAttribute("aria-current", "true");
    expect(screen.getByText("сейчас онлайн")).toBeInTheDocument();
    expect(screen.getByText("Привет! У нас совпали интересы")).toBeInTheDocument();
    expect(screen.getByText("Ваши сообщения видны только вам двоим")).toBeInTheDocument();
    expect(screen.getByText("Это все диалоги")).toBeInTheDocument();
  });

  it("marks own messages with the me bubble class", async () => {
    stubMessagesApi();
    const { container } = renderMessages();
    await screen.findByText("Привет! Да, кино и театр");

    const mine = container.querySelector(".bubble.me");
    expect(mine).toHaveTextContent("Привет! Да, кино и театр");
    expect(container.querySelectorAll(".bubble")).toHaveLength(3);
  });

  it("switches the active thread when another dialog is clicked", async () => {
    stubMessagesApi();
    renderMessages();
    await screen.findByText("Привет! У нас совпали интересы");

    fireEvent.click(dialogButton("Олег"));

    expect(await screen.findByText("Тогда договорились")).toBeInTheDocument();
    expect(screen.getByText("не в сети")).toBeInTheDocument();
    expect(dialogButton("Олег")).toHaveAttribute("aria-current", "true");
    expect(screen.queryByText("Привет! У нас совпали интересы")).toBeNull();
  });

  it("opens the dialog named by ?with=<userId> and ignores unknown ids", async () => {
    stubMessagesApi();
    renderMessages("/messages?with=12");
    expect(await screen.findByText("Тогда договорились")).toBeInTheDocument();
    expect(dialogButton("Олег")).toHaveAttribute("aria-current", "true");
  });

  it("sends a message, appends it and clears the composer", async () => {
    const fetchMock = stubMessagesApi();
    renderMessages();
    await screen.findByText("Привет! У нас совпали интересы");

    const composer = screen.getByLabelText("Сообщение");
    fireEvent.change(composer, { target: { value: "  Новое сообщение  " } });
    fireEvent.click(screen.getByRole("button", { name: "Отправить" }));

    // the new bubble plus the updated dialog preview
    expect(await screen.findAllByText(/Новое сообщение/)).toHaveLength(2);
    expect(composer).toHaveValue("");
    const sendIndex = fetchMock.mock.calls.findIndex(
      ([input, init]) =>
        String(input).includes("/matches/101/messages") && (init as RequestInit)?.method === "POST",
    );
    expect(sendIndex).toBeGreaterThanOrEqual(0);
    expect(bodyOf(fetchMock, sendIndex)).toEqual({ body: "Новое сообщение" });
    // the dialog preview follows the new last message
    expect(dialogButton("Юлия")).toHaveTextContent("Новое сообщение");
  });

  it("does not send empty or whitespace-only messages", async () => {
    const fetchMock = stubMessagesApi();
    renderMessages();
    await screen.findByText("Привет! У нас совпали интересы");

    fireEvent.change(screen.getByLabelText("Сообщение"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Отправить" }));

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(
          ([input, init]) =>
            String(input).includes("/messages") && (init as RequestInit)?.method === "POST",
        ),
      ).toHaveLength(0),
    );
  });

  it("keeps the typed text and shows the server message when sending fails", async () => {
    stubMessagesApi({ onSend: () => fail(403, "FORBIDDEN", "Диалог закрыт") });
    renderMessages();
    await screen.findByText("Привет! У нас совпали интересы");

    const composer = screen.getByLabelText("Сообщение");
    fireEvent.change(composer, { target: { value: "Привет" } });
    fireEvent.click(screen.getByRole("button", { name: "Отправить" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Диалог закрыт");
    expect(composer).toHaveValue("Привет");
  });

  it("filters dialogs by name, last message, history text and case-insensitively", async () => {
    stubMessagesApi();
    renderMessages();
    await screen.findByText("Привет! У нас совпали интересы");
    const search = screen.getByLabelText("Поиск по сообщениям");

    fireEvent.change(search, { target: { value: "КИНО" } });
    expect(dialogButton("Юлия")).toBeInTheDocument();
    expect(() => dialogButton("Олег")).toThrow();

    fireEvent.change(search, { target: { value: "договорились" } });
    expect(dialogButton("Олег")).toBeInTheDocument();
    expect(() => dialogButton("Юлия")).toThrow();

    fireEvent.change(search, { target: { value: "Олег" } });
    expect(dialogButton("Олег")).toBeInTheDocument();
    expect(() => dialogButton("Юлия")).toThrow();

    fireEvent.change(search, { target: { value: "zzzz" } });
    expect(screen.getByText("Диалогов не найдено")).toBeInTheDocument();

    fireEvent.change(search, { target: { value: "  " } });
    expect(dialogButton("Юлия")).toBeInTheDocument();
    expect(dialogButton("Олег")).toBeInTheDocument();
  });

  it("renders incoming Cupid arrows and opens the chat on accept", async () => {
    stubMessagesApi({
      histories: {
        101: [chatMessage()],
        102: [],
        201: [],
      },
    });
    renderMessages();
    await screen.findByText("Привет! У нас совпали интересы");

    expect(screen.getByRole("region", { name: "Входящие Стрелы Купидона" })).toBeInTheDocument();
    expect(screen.getByText("Понравился ваш профиль")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Принять" }));

    expect(await screen.findByText("Заявка принята — чат открыт")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Входящие Стрелы Купидона" })).toBeNull();
    await waitFor(() => expect(dialogButton("Марина")).toHaveAttribute("aria-current", "true"));
  });

  it("removes the arrow and reports decline without reloading matches", async () => {
    const fetchMock = stubMessagesApi();
    renderMessages();
    await screen.findByText("Привет! У нас совпали интересы");

    const listCalls = () =>
      fetchMock.mock.calls.filter(([input]) => String(input).endsWith("/api/matches")).length;
    const before = listCalls();

    fireEvent.click(screen.getByRole("button", { name: "Отклонить" }));

    expect(await screen.findByText("Заявка отклонена")).toBeInTheDocument();
    expect(screen.queryByText("Понравился ваш профиль")).toBeNull();
    expect(listCalls()).toBe(before);
  });

  it("reports acceptance even when the server created no match", async () => {
    stubMessagesApi({ onAccept: () => ok({ status: "accepted", match: null }) });
    renderMessages();
    await screen.findByText("Привет! У нас совпали интересы");

    fireEvent.click(screen.getByRole("button", { name: "Принять" }));

    expect(await screen.findByText("Заявка принята — чат открыт")).toBeInTheDocument();
    expect(screen.queryByText("Понравился ваш профиль")).toBeNull();
  });

  it("shows the server message when answering an arrow fails", async () => {
    stubMessagesApi({ onAccept: () => fail(410, "GONE", "Заявка уже обработана") });
    renderMessages();
    await screen.findByText("Привет! У нас совпали интересы");

    fireEvent.click(screen.getByRole("button", { name: "Принять" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Заявка уже обработана");
    expect(screen.getByText("Понравился ваш профиль")).toBeInTheDocument();
  });

  it("does not render the inbox section when there are no incoming arrows", async () => {
    stubMessagesApi({ incoming: [] });
    renderMessages();
    await screen.findByText("Привет! У нас совпали интересы");
    expect(screen.queryByRole("region", { name: "Входящие Стрелы Купидона" })).toBeNull();
  });

  it("shows the placeholder thread when there are no dialogs at all", async () => {
    stubMessagesApi({ matches: [], histories: {}, incoming: [] });
    renderMessages();

    expect(await screen.findByText("Выберите диалог")).toBeInTheDocument();
    expect(screen.getByText("Здесь появятся ваши сообщения")).toBeInTheDocument();
    expect(screen.getByText("Диалогов не найдено")).toBeInTheDocument();
    expect(screen.queryByLabelText("Сообщение")).toBeNull();
  });

  it("shows a status when loading fails", async () => {
    stubMessagesApi({ loadFails: true });
    renderMessages();

    expect(await screen.findByRole("status")).toHaveTextContent("Не удалось загрузить сообщения");
    expect(screen.getByText("Выберите диалог")).toBeInTheDocument();
  });

  it("stays on the first dialog for an unknown ?with= id", async () => {
    stubMessagesApi();
    renderMessages("/messages?with=999");
    expect(await screen.findByText("Привет! У нас совпали интересы")).toBeInTheDocument();
    expect(dialogButton("Юлия")).toHaveAttribute("aria-current", "true");
  });

  /* ---------- нагрузка / устойчивость ---------- */

  it("does not double-send a message on two rapid send clicks", async () => {
    const fetchMock = stubMessagesApi();
    renderMessages();
    await screen.findByText("Привет! У нас совпали интересы");

    const composer = screen.getByLabelText("Сообщение");
    fireEvent.change(composer, { target: { value: "  Быстрое сообщение  " } });

    const sendBtn = screen.getByRole("button", { name: "Отправить" });
    fireEvent.click(sendBtn);
    fireEvent.click(sendBtn);

    await waitFor(() => screen.findAllByText(/Быстрое сообщение/));
    expect(await screen.findAllByText(/Быстрое сообщение/)).toHaveLength(2);
    const sendCalls = fetchMock.mock.calls.filter(
      ([input, init]) =>
        String(input).includes("/messages") && (init as RequestInit)?.method === "POST",
    );
    expect(sendCalls).toHaveLength(1);
    const sendIndex = fetchMock.mock.calls.findIndex(
      ([input, init]) =>
        String(input).includes("/matches/101/messages") && (init as RequestInit)?.method === "POST",
    );
    expect(sendIndex).toBeGreaterThanOrEqual(0);
    expect(bodyOf(fetchMock, sendIndex)).toEqual({ body: "Быстрое сообщение" });
    expect(composer).toHaveValue("");
  });

  it("switches active dialog rapidly several times without losing state", async () => {
    stubMessagesApi();
    renderMessages();
    await screen.findByText("Привет! У нас совпали интересы");

    fireEvent.click(dialogButton("Олег"));
    expect(await screen.findByText("Тогда договорились"));
    expect(dialogButton("Олег")).toHaveAttribute("aria-current", "true");

    fireEvent.click(dialogButton("Юлия"));
    expect(await screen.findByText("Привет! У нас совпали интересы"));
    expect(dialogButton("Юлия")).toHaveAttribute("aria-current", "true");

    fireEvent.click(dialogButton("Олег"));
    expect(await screen.findByText("Тогда договорились"));
    expect(dialogButton("Олег")).toHaveAttribute("aria-current", "true");

    fireEvent.click(dialogButton("Юлия"));
    expect(await screen.findByText("Привет! У нас совпали интересы"));
    expect(dialogButton("Юлия")).toHaveAttribute("aria-current", "true");
  });
});
