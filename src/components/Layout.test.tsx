import { act, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import type { Me } from "../api";
import { Layout } from "./Layout";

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

function okResponse(data: unknown): Response {
  return { ok: true, status: 200, json: async () => data } as Response;
}

function installFetch(getSenders: () => number, getNewMatches = () => 0) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/me") return okResponse(me);
      if (url === "/api/messages/unread") {
        const senders = getSenders();
        return okResponse({ senders, messages: senders * 2, chats: [] });
      }
      if (url === "/api/matches") {
        return okResponse(
          Array.from({ length: getNewMatches() }, (_, index) => ({ id: index + 1, is_new: true })),
        );
      }
      throw new Error(`Unexpected request: ${url}`);
    }),
  );
}

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={["/app"]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/app" element={<div>Контент</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("показывает справа от «Сообщения» число написавших и убирает кружок после прочтения", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  let senders = 3;
  installFetch(() => senders);
  renderLayout();

  const link = await screen.findByRole("link", { name: /Сообщения/ });
  await waitFor(() => expect(link.querySelector(".badge")?.textContent).toBe("3"));
  expect(link).toHaveTextContent("непрочитанных диалогов: 3");

  senders = 0;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(8000);
  });
  expect(screen.getByRole("link", { name: "Сообщения" }).querySelector(".badge")).toBeNull();
});

it("не показывает кружок, когда непрочитанных нет", async () => {
  installFetch(() => 0);
  renderLayout();

  const link = await screen.findByRole("link", { name: "Сообщения" });
  expect(link.querySelector(".badge")).toBeNull();
});

it("показывает справа от «Симпатии» число новых совпадений и убирает кружок после просмотра", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  let newMatches = 1;
  installFetch(
    () => 0,
    () => newMatches,
  );
  renderLayout();

  const link = await screen.findByRole("link", { name: /Симпатии/ });
  await waitFor(() => expect(link.querySelector(".badge")?.textContent).toBe("1"));
  expect(link).toHaveTextContent("новых совпадений: 1");

  newMatches = 0;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(8000);
  });
  expect(screen.getByRole("link", { name: "Симпатии" }).querySelector(".badge")).toBeNull();
});
