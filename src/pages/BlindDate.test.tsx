import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import type { BlindDateState, BlindDateView, Me } from "../api";
import { BlindDate } from "./BlindDate";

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

const partner = {
  id: 3,
  name: "Юля",
  age: 28,
  zodiac: "Рак",
  city: "Москва",
  gender: "female",
  goal: "relationships",
  about: "Люблю музыку",
  quote: "Хорошая музыка всегда рядом",
  photo_url: null,
  interests: ["Музыка"],
  is_demo: true,
};

function okResponse(data: unknown): Response {
  return { ok: true, status: 200, json: async () => data } as Response;
}

function installFetch() {
  const activeDate: BlindDateView = {
    id: 1,
    status: "active",
    my_rating: null,
    their_rating: null,
    partner: null,
    match_id: null,
    created_at: "2026-01-01T00:00:00.000Z",
  };
  const active: BlindDateState = { status: "active", date: activeDate, messages: [] };
  const revealed: BlindDateState = {
    status: "revealed",
    date: {
      ...activeDate,
      status: "revealed",
      my_rating: "like",
      their_rating: "like",
      partner,
      match_id: 42,
    },
    messages: [],
  };

  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url === "/api/messages/unread") {
        return okResponse({ senders: 0, messages: 0, chats: [] });
      }
      if (url === "/api/blind-date" && method === "GET") return okResponse(active);
      if (url === "/api/blind-date/start" && method === "POST") return okResponse(active);
      if (url === "/api/blind-date/rate" && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as { rating?: string };
        if (body.rating === "end") {
          return okResponse({
            status: "closed",
            date: {
              ...activeDate,
              status: "closed",
              my_rating: "dislike",
              partner: null,
              match_id: null,
            },
            messages: [],
          });
        }
        return okResponse(revealed);
      }
      if (url === "/api/blind-date/report" && method === "POST") {
        return okResponse({
          status: "reported",
          date: { ...activeDate, status: "reported" },
          messages: [],
        });
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    }),
  );
}

function renderBlindDate() {
  const refreshUnread = vi.fn(async () => {});
  render(
    <MemoryRouter initialEntries={["/app/blind-date"]}>
      <Routes>
        <Route element={<Outlet context={{ me, setMe: () => {}, refreshUnread }} />}>
          <Route path="/app/blind-date" element={<BlindDate />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  return { refreshUnread };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it("показывает анонимный чат и раскрывает анкету после «Понравилось»", async () => {
  installFetch();
  const { refreshUnread } = renderBlindDate();

  expect(await screen.findByRole("heading", { name: "Свидание вслепую" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Понравилось" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Завершить" })).toBeInTheDocument();
  expect(screen.getByText("Собеседник")).toBeInTheDocument();
  expect(screen.queryByText("Юля")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Понравилось" }));

  expect(await screen.findByText("Юля, 28")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Перейти в чат" })).toHaveAttribute(
    "href",
    "/app/messages?with=3",
  );
  expect(refreshUnread).toHaveBeenCalled();
});

it("позволяет завершить свидание кнопкой «Завершить»", async () => {
  installFetch();
  renderBlindDate();

  expect(await screen.findByRole("heading", { name: "Свидание вслепую" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Завершить и пожаловаться" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Завершить" }));

  expect(await screen.findByRole("status")).toHaveTextContent("Свидание завершено");
  expect(screen.getByRole("button", { name: "Начать свидание вслепую" })).toBeInTheDocument();
});
