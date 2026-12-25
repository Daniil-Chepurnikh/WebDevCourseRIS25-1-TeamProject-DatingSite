import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import type { ChatMessage, MatchListItem, Me } from "../api";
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

function okResponse(data: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => data } as Response;
}

function installFetch() {
  const matches = [matchItem(1, "Анна", "Как дела?", 2), matchItem(2, "Игорь", "Привет", 1)];
  const histories: Record<number, ChatMessage[]> = {
    1: [msg(1, 1, 11, "Привет"), msg(2, 1, 11, "Как дела?")],
    2: [msg(3, 2, 12, "Привет")],
  };
  const calls: Array<{ url: string; method: string }> = [];

  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      calls.push({ url, method });

      if (url === "/api/me") return okResponse(me);
      // На случай если компонент всё же запросит /api/cupid: входящая стрела не должна попасть в сообщения.
      if (url === "/api/cupid") {
        return okResponse({
          limit: 3,
          remaining: 2,
          incoming: [
            {
              id: 77,
              body: "Вам прилетела стрела Купидона",
              status: "pending",
              created_at: "2026-01-01T12:00:00.000Z",
              from: { id: 99, name: "Милена", photo_url: null, city: null },
            },
          ],
        });
      }
      if (url === "/api/matches" && method === "GET") return okResponse(matches);
      const historyMatch = /^\/api\/matches\/(\d+)\/messages$/.exec(url);
      if (historyMatch && method === "GET") {
        return okResponse(histories[Number(historyMatch[1])] ?? []);
      }
      const readMatch = /^\/api\/matches\/(\d+)\/read$/.exec(url);
      if (readMatch && method === "POST") {
        const found = matches.find((m) => m.id === Number(readMatch[1]));
        if (found) found.unread_count = 0;
        return okResponse({ id: Number(readMatch[1]), read: true });
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    }),
  );
  return calls;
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

it("сначала не открывает ни один чат и показывает число непрочитанных у каждого диалога", async () => {
  const calls = installFetch();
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
});

it("сбрасывает кружок выбранного диалога при открытии", async () => {
  const calls = installFetch();
  const { refreshUnread } = renderMessages();

  await waitFor(() => expect(screen.getByRole("button", { name: /Игорь/ })).toBeInTheDocument());

  fireEvent.click(screen.getByRole("button", { name: /Игорь/ }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: /Игорь/ }).querySelector(".badge")).toBeNull(),
  );
  expect(calls).toContainEqual({ url: "/api/matches/2/read", method: "POST" });
  expect(refreshUnread).toHaveBeenCalled();
  expect(screen.queryByText("Выберите чат для начала общения")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Анна/ }).querySelector(".badge")?.textContent).toBe(
    "2",
  );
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

it("не показывает Стрелы Купидона и кнопки Принять/Отклонить в сообщениях", async () => {
  const calls = installFetch();
  renderMessages();

  await waitFor(() => expect(screen.getByRole("button", { name: /Игорь/ })).toBeInTheDocument());
  expect(calls.some((call) => call.url === "/api/cupid")).toBe(false);
  expect(screen.queryByText("Стрелы Купидона")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Принять" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Отклонить" })).not.toBeInTheDocument();
  expect(screen.queryByText("Вам прилетела стрела Купидона")).not.toBeInTheDocument();
});
