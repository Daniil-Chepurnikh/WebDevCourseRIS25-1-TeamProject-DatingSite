import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import type { ArrowView, ChatMessage, MatchListItem, Me } from "../api";
import { Messages } from "./Messages";

const me: Me = {
  id: 7,
  email: "anna@example.com",
  name: "Анна",
  birth_date: "1996-05-15",
  phone: null,
  gender: "female",
  goal: "friends",
  about: null,
  quote: null,
  zodiac: "Телец",
  looking_for: "all",
  photo_url: null,
  is_hidden: false,
  accept_cupid_arrows: true,
  city: null,
  interests: [],
};

function matchItem(id: number, name: string, body: string, unread_count: number): MatchListItem {
  return {
    id,
    created_at: "2026-01-01T00:00:00.000Z",
    is_new: false,
    unread_count,
    user: {
      id: id + 10,
      name,
      photo_url: null,
      online: false,
      last_seen_at: "2026-01-01T00:00:00.000Z",
    },
    profile: {
      age: 28,
      zodiac: "Телец",
      city: "Москва",
      gender: "female",
      goal: "friends",
      about: null,
      quote: null,
      interests: [],
      shared_interests_count: 0,
    },
    last_message: {
      id: id * 10,
      sender_id: id + 10,
      body,
      is_system: false,
      created_at: "2026-01-01T12:00:00.000Z",
    },
  };
}

function msg(id: number, match_id: number, sender_id: number, body: string): ChatMessage {
  return {
    id,
    match_id,
    sender_id,
    body,
    is_system: false,
    created_at: "2026-01-01T12:00:00.000Z",
  };
}

const arrow: ArrowView = {
  id: 77,
  body: "Вам прилетела стрела Купидона",
  status: "pending",
  created_at: "2026-01-01T12:00:00.000Z",
  from: { id: 99, name: "Милена", photo_url: null, city: null },
};

function okResponse(data: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => data } as Response;
}

function errorResponse(status: number, code: string, message: string): Response {
  return okResponse({ error: { code, message } }, status);
}

interface FetchOptions {
  arrows?: ArrowView[];
  acceptResult?: { status: number; body: unknown };
}

function installFetch(options: FetchOptions = {}) {
  const matches = [matchItem(1, "Анна", "Как дела?", 2), matchItem(2, "Игорь", "Привет", 1)];
  const histories: Record<number, ChatMessage[]> = {
    1: [msg(1, 1, 11, "Привет"), msg(2, 1, 11, "Как дела?")],
    2: [msg(3, 2, 12, "Привет")],
  };
  let incoming = [...(options.arrows ?? [])];
  const calls: Array<{ url: string; method: string; body?: unknown }> = [];

  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
      calls.push({ url, method, body });

      if (url === "/api/me") return okResponse(me);
      if (url === "/api/cupid" && method === "GET") {
        return okResponse({ limit: 3, remaining: 2, incoming });
      }
      if (url.startsWith("/api/matches?") && method === "GET") {
        const search = new URL(url, "http://localhost").searchParams.get("search")?.toLowerCase();
        const filtered = search
          ? matches.filter(
              (m) =>
                m.user.name.toLowerCase().includes(search) ||
                (m.last_message?.body.toLowerCase().includes(search) ?? false),
            )
          : matches;
        return okResponse(filtered);
      }
      if (url === "/api/matches" && method === "GET") return okResponse(matches);
      const historyMatch = /^\/api\/matches\/(\d+)\/messages(?:\?.*)?$/.exec(url);
      if (historyMatch && method === "GET") {
        return okResponse(histories[Number(historyMatch[1])] ?? []);
      }
      const readMatch = /^\/api\/matches\/(\d+)\/read$/.exec(url);
      if (readMatch && method === "POST") {
        const found = matches.find((m) => m.id === Number(readMatch[1]));
        if (found) found.unread_count = 0;
        return okResponse({ id: Number(readMatch[1]), read: true });
      }
      const acceptMatch = /^\/api\/cupid\/(\d+)\/accept$/.exec(url);
      if (acceptMatch && method === "POST") {
        const result = options.acceptResult ?? {
          status: 200,
          body: { status: "accepted", match: { id: 5 } },
        };
        if (result.status !== 200)
          return errorResponse(result.status, "ALREADY_ANSWERED", "На эту заявку уже дан ответ");
        incoming = incoming.filter((item) => item.id !== Number(acceptMatch[1]));
        matches.push(matchItem(5, "Милена", "Стрела Купидона принята", 0));
        return okResponse(result.body);
      }
      const declineMatch = /^\/api\/cupid\/(\d+)\/decline$/.exec(url);
      if (declineMatch && method === "POST") {
        incoming = incoming.filter((item) => item.id !== Number(declineMatch[1]));
        return okResponse({ status: "declined", match: null });
      }
      if (url === "/api/reports" && method === "POST") {
        return okResponse({ reported: true, id: 1 }, 201);
      }
      if (url === "/api/blocks" && method === "POST") {
        const blocked = matches.find((m) => m.user.id === body?.blocked_id);
        if (blocked) matches.splice(matches.indexOf(blocked), 1);
        return okResponse({ blocked: true });
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    }),
  );
  return { calls, matches };
}

function renderMessages() {
  const refreshUnread = vi.fn(async () => {});
  render(
    <MemoryRouter initialEntries={["/app/messages"]}>
      <Routes>
        <Route element={<Outlet context={{ me, setMe: () => {}, refreshUnread }} />}>
          <Route path="/app/messages" element={<Messages />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  return { refreshUnread };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it("сначала не открывает ни один чат, не грузит все истории и показывает число непрочитанных", async () => {
  const { calls } = installFetch();
  renderMessages();

  await waitFor(() =>
    expect(screen.getByRole("button", { name: /Игорь/ }).querySelector(".badge")?.textContent).toBe(
      "1",
    ),
  );
  expect(screen.getByRole("button", { name: /Анна/ }).querySelector(".badge")?.textContent).toBe(
    "2",
  );
  expect(screen.getByText("Выберите чат для начала общения")).toBeInTheDocument();
  expect(calls.some((call) => call.url.endsWith("/read"))).toBe(false);
  expect(calls.some((call) => call.url.includes("/messages"))).toBe(false);
});

it("лениво загружает историю выбранного диалога и сбрасывает кружок", async () => {
  const { calls } = installFetch();
  const { refreshUnread } = renderMessages();

  await waitFor(() => expect(screen.getByRole("button", { name: /Игорь/ })).toBeInTheDocument());

  fireEvent.click(screen.getByRole("button", { name: /Игорь/ }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: /Игорь/ }).querySelector(".badge")).toBeNull(),
  );
  expect(calls).toContainEqual({ url: "/api/matches/2/read", method: "POST", body: undefined });
  expect(calls.some((call) => call.url === "/api/matches/2/messages?limit=50")).toBe(true);
  expect(calls.some((call) => call.url.startsWith("/api/matches/1/messages"))).toBe(false);
  expect(refreshUnread).toHaveBeenCalled();
  expect(screen.queryByText("Выберите чат для начала общения")).not.toBeInTheDocument();
  const thread = await screen.findByRole("region", { name: "Диалог с Игорь" });
  expect(await within(thread).findByText("Привет")).toBeInTheDocument();
});

it("закрывает открытый чат по Esc и возвращает надпись о выборе чата", async () => {
  installFetch();
  renderMessages();

  await waitFor(() => expect(screen.getByRole("button", { name: /Игорь/ })).toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: /Игорь/ }));
  await waitFor(() =>
    expect(screen.queryByText("Выберите чат для начала общения")).not.toBeInTheDocument(),
  );

  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.getByText("Выберите чат для начала общения")).toBeInTheDocument();

  // Повторный Esc и опрос сервера не открывают чат заново.
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.getByText("Выберите чат для начала общения")).toBeInTheDocument();
});

it("показывает входящие Стрелы Купидона и принимает их", async () => {
  const { calls } = installFetch({ arrows: [arrow] });
  const { refreshUnread } = renderMessages();

  const inbox = await screen.findByRole("region", { name: "Входящие Стрелы Купидона" });
  expect(within(inbox).getByText("Милена")).toBeInTheDocument();
  expect(within(inbox).getByText("Вам прилетела стрела Купидона")).toBeInTheDocument();

  fireEvent.click(within(inbox).getByRole("button", { name: "Принять" }));

  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent(
      "Стрела от Милена принята — диалог открыт",
    ),
  );
  expect(calls.some((call) => call.url === "/api/cupid/77/accept" && call.method === "POST")).toBe(
    true,
  );
  expect(screen.queryByRole("region", { name: "Входящие Стрелы Купидона" })).toBeNull();
  expect(await screen.findByRole("button", { name: /Милена/ })).toBeInTheDocument();
  expect(refreshUnread).toHaveBeenCalled();
});

it("отклоняет входящую стрелу и сообщает об уже данном ответе", async () => {
  const { calls } = installFetch({ arrows: [arrow] });
  renderMessages();

  const inbox = await screen.findByRole("region", { name: "Входящие Стрелы Купидона" });
  fireEvent.click(within(inbox).getByRole("button", { name: "Отклонить" }));

  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("Стрела от Милена отклонена"),
  );
  expect(calls.some((call) => call.url === "/api/cupid/77/decline" && call.method === "POST")).toBe(
    true,
  );
  expect(screen.queryByRole("region", { name: "Входящие Стрелы Купидона" })).toBeNull();
});

it("сообщает, если на заявку уже дан ответ", async () => {
  installFetch({ arrows: [arrow], acceptResult: { status: 409, body: {} } });
  renderMessages();

  const inbox = await screen.findByRole("region", { name: "Входящие Стрелы Купидона" });
  fireEvent.click(within(inbox).getByRole("button", { name: "Принять" }));

  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("На эту заявку уже дан ответ"),
  );
  expect(screen.queryByRole("region", { name: "Входящие Стрелы Купидона" })).toBeNull();
});

it("ищет диалоги по переписке на сервере", async () => {
  const { calls } = installFetch();
  renderMessages();

  await waitFor(() => expect(screen.getByRole("button", { name: /Игорь/ })).toBeInTheDocument());
  fireEvent.change(screen.getByLabelText("Поиск по сообщениям"), { target: { value: "как" } });

  await waitFor(() =>
    expect(calls.some((call) => call.url === "/api/matches?search=%D0%BA%D0%B0%D0%BA")).toBe(true),
  );
  await waitFor(() => expect(screen.queryByRole("button", { name: /Игорь/ })).toBeNull());
  expect(screen.getByRole("button", { name: /Анна/ })).toBeInTheDocument();
});

it("позволяет пожаловаться на собеседника из меню диалога", async () => {
  const { calls } = installFetch();
  renderMessages();

  await waitFor(() => expect(screen.getByRole("button", { name: /Игорь/ })).toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: /Игорь/ }));
  await screen.findByRole("region", { name: "Диалог с Игорь" });
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Действия с диалогом" })).toBeInTheDocument(),
  );

  fireEvent.click(screen.getByRole("button", { name: "Действия с диалогом" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Пожаловаться" }));

  const dialog = await screen.findByRole("dialog", { name: "Пожаловаться на Игорь" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Отправить жалобу" }));

  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Жалоба отправлена"));
  expect(calls).toContainEqual({
    url: "/api/reports",
    method: "POST",
    body: { reported_id: 12, reason: "Спам", context: "chat" },
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("блокирует собеседника из меню диалога и убирает чат", async () => {
  const { calls } = installFetch();
  renderMessages();

  await waitFor(() => expect(screen.getByRole("button", { name: /Игорь/ })).toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: /Игорь/ }));
  await screen.findByRole("region", { name: "Диалог с Игорь" });
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Действия с диалогом" })).toBeInTheDocument(),
  );

  fireEvent.click(screen.getByRole("button", { name: "Действия с диалогом" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Заблокировать" }));

  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("Пользователь Игорь заблокирован"),
  );
  expect(calls).toContainEqual({
    url: "/api/blocks",
    method: "POST",
    body: { blocked_id: 12 },
  });
  await waitFor(() => expect(screen.queryByRole("button", { name: /Игорь/ })).toBeNull());
  expect(screen.getByText("Выберите чат для начала общения")).toBeInTheDocument();
});
