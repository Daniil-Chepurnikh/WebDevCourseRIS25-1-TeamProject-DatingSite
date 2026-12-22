import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import type { Me } from "../api";
import { Settings } from "./Settings";

const savedUser: Me = {
  id: 7,
  email: "anna@example.com",
  name: "Анна",
  birth_date: "1996-05-15",
  phone: "+79991234567",
  gender: "female",
  goal: "friends",
  about: "О себе",
  quote: "Цитата",
  zodiac: "Телец",
  looking_for: "men",
  photo_url: null,
  is_hidden: false,
  accept_cupid_arrows: false,
  city: { id: 1, name_ru: "Москва", name_en: "Moscow" },
  interests: [],
};

function okResponse(data: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => data,
  } as Response;
}

function installFetch() {
  const calls: Array<{ url: string; method: string; body: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body =
        typeof init?.body === "string" && init.body.length > 0
          ? (JSON.parse(init.body) as unknown)
          : undefined;
      calls.push({ url, method, body });
      if (url === "/api/me" && method === "PATCH") return okResponse(savedUser);
      throw new Error(`Unexpected request: ${method} ${url}`);
    }),
  );
  return calls;
}

function MeProvider({ initialMe }: { initialMe: Me | null }) {
  const [me, setMe] = useState<Me | null>(initialMe);
  return (
    <>
      <button type="button" onClick={() => setMe(savedUser)}>
        Загрузить профиль
      </button>
      <Outlet context={{ me, setMe }} />
    </>
  );
}

function renderSettings(initialMe: Me | null) {
  return render(
    <MemoryRouter initialEntries={["/app/settings"]}>
      <Routes>
        <Route element={<MeProvider initialMe={initialMe} />}>
          <Route path="/app/settings" element={<Settings />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it("сразу показывает сохранённое состояние тумблера, если профиль уже загружен", async () => {
  const calls = installFetch();
  renderSettings(savedUser);

  // Первый же рендер содержит серверное значение — мелькания включённого положения нет.
  const cupidSwitch = screen.getByRole("switch", { name: /Принимать Стрелы Купидона/ });
  expect(cupidSwitch).toHaveAttribute("aria-checked", "false");

  fireEvent.click(cupidSwitch);
  expect(cupidSwitch).toHaveAttribute("aria-checked", "true");
  fireEvent.click(screen.getByRole("button", { name: "Сохранить изменения" }));
  await waitFor(() => {
    expect(calls).toContainEqual({
      url: "/api/me",
      method: "PATCH",
      body: { is_hidden: false, accept_cupid_arrows: true },
    });
  });
});

it("не показывает тумблеры до загрузки профиля, а затем сразу с серверным значением", () => {
  installFetch();
  renderSettings(null);

  expect(screen.queryByRole("switch", { name: /Принимать Стрелы Купидона/ })).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("Загрузка настроек…");

  fireEvent.click(screen.getByRole("button", { name: "Загрузить профиль" }));
  expect(screen.getByRole("switch", { name: /Принимать Стрелы Купидона/ })).toHaveAttribute(
    "aria-checked",
    "false",
  );
});
