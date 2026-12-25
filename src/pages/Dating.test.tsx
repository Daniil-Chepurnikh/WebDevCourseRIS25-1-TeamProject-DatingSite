import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dating } from "./Dating";

const me = {
  id: 1,
  email: "demo@example.com",
  name: "Демо",
  birth_date: "1995-04-12",
  phone: null,
  gender: "male",
  goal: "relationships",
  about: null,
  quote: null,
  zodiac: null,
  looking_for: "all",
  photo_url: null,
  is_hidden: false,
  accept_cupid_arrows: true,
  city: null,
  interests: [],
};

const reference = { cities: [], interests: [] };

const candidate = {
  id: 9,
  name: "никита",
  age: 18,
  gender: "male",
  goal: "friends",
  about: "О себе",
  quote: null,
  zodiac: null,
  photo_url: null,
  online: false,
  accepts_cupid_arrows: true,
  interests: [],
  city: null,
  shared_interests_count: 0,
};

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function mockApi(remaining: number, arrowRemaining: number) {
  return vi.fn((url: string, init?: RequestInit) => {
    if (url.startsWith("/api/discover")) {
      return Promise.resolve(jsonResponse({ items: [candidate], next_cursor: null }));
    }
    if (url === "/api/me") return Promise.resolve(jsonResponse(me));
    if (url === "/api/reference") return Promise.resolve(jsonResponse(reference));
    if (url === "/api/cupid" && init?.method === "POST") {
      return Promise.resolve(jsonResponse({ arrow: {}, remaining: arrowRemaining }));
    }
    if (url === "/api/cupid") {
      return Promise.resolve(jsonResponse({ limit: 3, remaining, incoming: [] }));
    }
    return Promise.resolve(jsonResponse({}));
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Dating cupid arrow flow", () => {
  it("hides action buttons while composing an arrow and removes the card after sending", async () => {
    const fetchMock = mockApi(3, 2);
    vi.stubGlobal("fetch", fetchMock);

    render(<Dating />);
    await screen.findByRole("heading", { name: /никита, 18/ });

    fireEvent.click(screen.getByRole("button", { name: "Стрела Купидона" }));
    expect(screen.queryByRole("button", { name: "Пропустить" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Нравится" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Стрела Купидона" })).toBeNull();
    expect(screen.getByLabelText(/Стрела Купидона — одно короткое сообщение/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Стрела Купидона — одно короткое сообщение/), {
      target: { value: "Привет!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Отправить стрелу" }));

    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: /никита, 18/ })).toBeNull();
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Стрела отправлена пользователю никита. Осталось 2 из 3",
    );
    expect(
      fetchMock.mock.calls.some(([url, init]) => url === "/api/cupid" && init?.method === "POST"),
    ).toBe(true);
  });

  it("reports no arrows left when the last arrow was sent", async () => {
    const fetchMock = mockApi(1, 0);
    vi.stubGlobal("fetch", fetchMock);

    render(<Dating />);
    await screen.findByRole("heading", { name: /никита, 18/ });

    fireEvent.click(screen.getByRole("button", { name: "Стрела Купидона" }));
    fireEvent.change(screen.getByLabelText(/Стрела Купидона — одно короткое сообщение/), {
      target: { value: "Привет!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Отправить стрелу" }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "Стрела отправлена пользователю никита. На этой неделе стрел не осталось",
      );
    });
    expect(screen.queryByRole("heading", { name: /никита, 18/ })).toBeNull();
  });

  it("показывает входящую стрелу Купидона под карточкой", async () => {
    const arrowCandidate = {
      ...candidate,
      id: 10,
      name: "Милена",
      incoming_arrow: {
        id: 77,
        body: "ты мне нрав",
        from_name: "Милена",
        created_at: "2026-12-25T12:00:00.000Z",
      },
    };
    const fetchMock = vi.fn((url: string) => {
      if (url.startsWith("/api/discover")) {
        return Promise.resolve(jsonResponse({ items: [arrowCandidate], next_cursor: null }));
      }
      if (url === "/api/me") return Promise.resolve(jsonResponse(me));
      if (url === "/api/reference") return Promise.resolve(jsonResponse(reference));
      if (url === "/api/cupid") {
        return Promise.resolve(jsonResponse({ limit: 3, remaining: 3, incoming: [] }));
      }
      return Promise.resolve(jsonResponse({}));
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<Dating />);
    await screen.findByRole("heading", { name: /Милена, 18/ });

    expect(screen.getByText("Вам прилетела стрела Купидона!")).toBeInTheDocument();
    expect(
      screen.getByText('Пользователь Милена прислал(а) Вам сообщение : "ты мне нрав"'),
    ).toBeInTheDocument();
  });

  it("не оставляет надпись «Анкета пропущена» после перехода к следующей карточке", async () => {
    const next = { ...candidate, id: 10, name: "Милена", age: 20 };
    const fetchMock = vi.fn((url: string) => {
      if (url.startsWith("/api/discover")) {
        return Promise.resolve(jsonResponse({ items: [candidate, next], next_cursor: null }));
      }
      if (url === "/api/me") return Promise.resolve(jsonResponse(me));
      if (url === "/api/reference") return Promise.resolve(jsonResponse(reference));
      if (url === "/api/cupid") {
        return Promise.resolve(jsonResponse({ limit: 3, remaining: 3, incoming: [] }));
      }
      return Promise.resolve(jsonResponse({}));
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<Dating />);
    await screen.findByRole("heading", { name: /никита, 18/ });

    fireEvent.click(screen.getByRole("button", { name: "Пропустить" }));

    await screen.findByRole("heading", { name: /Милена, 20/ });
    expect(screen.queryByText("Анкета пропущена")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("");
  });
});

describe("Dating safety menu", () => {
  it("отправляет жалобу из меню «⋯» на карточке", async () => {
    const fetchMock = mockApi(3, 3);
    vi.stubGlobal("fetch", fetchMock);

    render(<Dating />);
    await screen.findByRole("heading", { name: /никита, 18/ });

    fireEvent.click(screen.getByRole("button", { name: "Действия безопасности" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Пожаловаться" }));

    const dialog = await screen.findByRole("dialog", { name: "Пожаловаться на никита" });
    fireEvent.click(within(dialog).getByLabelText("Другое"));
    fireEvent.change(within(dialog).getByLabelText("Опишите причину"), {
      target: { value: "Грубые сообщения" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Отправить жалобу" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Жалоба отправлена"));
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          url === "/api/reports" &&
          init?.method === "POST" &&
          String(init?.body).includes("Грубые сообщения"),
      ),
    ).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("блокирует анкету из меню «⋯» и убирает карточку", async () => {
    const fetchMock = mockApi(3, 3);
    vi.stubGlobal("fetch", fetchMock);

    render(<Dating />);
    await screen.findByRole("heading", { name: /никита, 18/ });

    fireEvent.click(screen.getByRole("button", { name: "Действия безопасности" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Заблокировать" }));

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Пользователь заблокирован"),
    );
    expect(screen.queryByRole("heading", { name: /никита, 18/ })).toBeNull();
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) => url === "/api/blocks" && init?.method === "POST",
      ),
    ).toBe(true);
  });
});
