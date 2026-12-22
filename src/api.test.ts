import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  api,
  apiMessage,
  getProfileCompletion,
  goalLabels,
  matchToPerson,
  patch,
  photoSrc,
  post,
  uploadPhoto,
} from "./api";
import type { MatchListItem, Person } from "./api";

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function matchItem(overrides: Partial<MatchListItem> = {}): MatchListItem {
  return {
    id: 1,
    created_at: "2026-01-01T00:00:00.000Z",
    is_new: false,
    unread_count: 0,
    user: {
      id: 10,
      name: "Анна",
      photo_url: "https://example.test/anna.png",
      online: true,
      last_seen_at: "2026-01-01T00:00:00.000Z",
    },
    profile: {
      age: 28,
      zodiac: "Телец",
      city: "Москва",
      gender: "female",
      goal: "relationships",
      about: "Люблю книги",
      quote: "Будь собой",
      interests: ["Книги", "Музыка"],
      shared_interests_count: 1,
    },
    last_message: null,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("фото профиля", () => {
  it("uploadPhoto отправляет WebP-байты с типом image/webp", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ photo_url: "/api/photos/7" }));
    vi.stubGlobal("fetch", fetchMock);
    const blob = new File(["webp"], "photo.webp", { type: "image/webp" });

    await expect(uploadPhoto(blob)).resolves.toEqual({ photo_url: "/api/photos/7" });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/me/photo");
    expect(init.method).toBe("POST");
    expect(init.body).toBe(blob);
    expect(init.headers).toEqual({ "Content-Type": "image/webp" });
  });

  it("photoSrc превращает относительный путь в абсолютный при публикации по ссылке", async () => {
    expect(photoSrc(null)).toBeNull();
    expect(photoSrc("https://example.test/photo.webp")).toBe("https://example.test/photo.webp");
    expect(photoSrc("/api/photos/7")).toBe("/api/photos/7");

    vi.stubEnv("VITE_API_URL", "https://dating.example.com/api/");
    const { photoSrc: publishedPhotoSrc } = await import("./api");
    expect(publishedPhotoSrc("/api/photos/7")).toBe("https://dating.example.com/api/photos/7");
  });
});

describe("HTTP-клиент API", () => {
  it("api выполняет GET с credentials и заголовком JSON", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(api<{ ok: boolean }>("/reference")).resolves.toEqual({ ok: true });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/reference");
    expect(init.method).toBeUndefined();
    expect(init.credentials).toBe("include");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(init.body).toBeUndefined();
  });

  it("post без тела не добавляет body, с телом сериализует JSON", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(jsonResponse({ created: true }));
    vi.stubGlobal("fetch", fetchMock);

    await post("/auth/logout");
    await post("/auth/login", { email: "a@example.com", password: "password123" });

    const [, firstInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(firstInit.method).toBe("POST");
    expect(firstInit.body).toBeUndefined();

    const [, secondInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(secondInit.method).toBe("POST");
    expect(JSON.parse(String(secondInit.body))).toEqual({
      email: "a@example.com",
      password: "password123",
    });
  });

  it("patch отправляет PATCH с JSON-телом", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ updated: true }));
    vi.stubGlobal("fetch", fetchMock);

    await patch("/me", { name: "Новое имя" });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/me");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({ name: "Новое имя" });
  });

  it("преобразует ошибку сервера в ApiError с кодом и сообщением", async () => {
    const response = jsonResponse(
      { error: { code: "VALIDATION", message: "Некорректные данные" } },
      422,
    );
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));

    const error = await api("/me").catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      name: "ApiError",
      status: 422,
      code: "VALIDATION",
      message: "Некорректные данные",
    });
  });

  it("использует безопасные значения по умолчанию для не-JSON и пустого тела ошибки", async () => {
    const nonJson = {
      ok: false,
      status: 502,
      json: async () => {
        throw new SyntaxError("Unexpected token");
      },
    } as unknown as Response;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(nonJson));

    await expect(api("/health")).rejects.toMatchObject({
      status: 502,
      code: "INTERNAL",
      message: "Не удалось выполнить запрос",
    });

    const emptyJson = {
      ok: false,
      status: 500,
      json: async () => ({}),
    } as unknown as Response;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(emptyJson));

    await expect(api("/health")).rejects.toMatchObject({
      status: 500,
      code: "INTERNAL",
      message: "Не удалось выполнить запрос",
    });
  });

  it("добавляет /api к VITE_API_URL и не дублирует суффикс", async () => {
    vi.stubEnv("VITE_API_URL", "https://api.example.test/");
    vi.resetModules();
    const first = await import("./api");
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    await first.api("/health");
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.example.test/api/health");

    vi.stubEnv("VITE_API_URL", "https://api.example.test/api/");
    vi.resetModules();
    const second = await import("./api");
    fetchMock.mockClear();
    await second.api("/health");
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.example.test/api/health");
  });
});

describe("apiMessage", () => {
  it("возвращает сообщение Error или общее сообщение для неизвестной ошибки", () => {
    expect(apiMessage(new ApiError(401, "UNAUTHORIZED", "Нужен вход"))).toBe("Нужен вход");
    expect(apiMessage(new Error("Сеть недоступна"))).toBe("Сеть недоступна");
    expect(apiMessage("строка")).toBe("Не удалось связаться с сервером");
    expect(apiMessage(null)).toBe("Не удалось связаться с сервером");
  });
});

describe("getProfileCompletion", () => {
  it("начинает с 40% и добавляет по 10% за каждое заполненное поле", () => {
    expect(getProfileCompletion({})).toBe(40);
    expect(
      getProfileCompletion({
        phone: "+79990000000",
        city: { id: 1 },
        about: "  Люблю путешествия  ",
        interests: [{ id: 1 }],
        photo_url: "https://example.test/photo.png",
        looking_for: "all",
        goal: "friends",
      }),
    ).toBe(100);
  });

  it("не засчитывает пустые строки, пустой список интересов и пробелы", () => {
    expect(
      getProfileCompletion({
        phone: "",
        city: null,
        about: "   ",
        interests: [],
        photo_url: "",
        looking_for: "  ",
        goal: null,
      }),
    ).toBe(40);
    expect(
      getProfileCompletion({
        about: "Описание",
        interests: [1, 2, 3],
      }),
    ).toBe(60);
  });

  it("не превышает 100%", () => {
    // Даже если структура с лишними данными — формула ограничена сверху.
    const result = getProfileCompletion({
      phone: "1",
      city: {},
      about: "a",
      interests: [1],
      photo_url: "p",
      looking_for: "all",
      goal: "friends",
    });
    expect(result).toBe(100);
    expect(Math.min(100, result)).toBe(100);
  });
});

describe("matchToPerson", () => {
  it("преобразует полный профиль совпадения", () => {
    const person = matchToPerson(matchItem(), 0);
    expect(person).toEqual<Person>({
      id: 10,
      name: "Анна",
      age: 28,
      city: "Москва",
      job: "Люблю книги",
      zodiac: "Телец",
      quote: "Будь собой",
      gender: "Женщины",
      goal: "Серьёзные отношения",
      interests: ["Книги", "Музыка"],
      distance: 0,
      online: true,
      color: "var(--avatar-1)",
      photo: "https://example.test/anna.png",
    });
  });

  it("подставляет значения по умолчанию для пустых полей", () => {
    const person = matchToPerson(
      matchItem({
        user: {
          id: 11,
          name: "Иван",
          photo_url: null,
          online: false,
          last_seen_at: "2026-01-01T00:00:00.000Z",
        },
        profile: {
          age: 35,
          zodiac: null,
          city: null,
          gender: null,
          goal: null,
          about: null,
          quote: null,
          interests: [],
          shared_interests_count: 0,
        },
      }),
    );
    expect(person).toMatchObject({
      city: "Без города",
      job: "",
      zodiac: "",
      quote: "",
      gender: "Не указан",
      goal: "",
      interests: [],
      photo: undefined,
      online: false,
    });
    expect("photo" in person).toBe(true);
  });

  it("различает все варианты пола и неизвестную цель", () => {
    const cases: Array<[MatchListItem["profile"]["gender"], Person["gender"]]> = [
      ["female", "Женщины"],
      ["male", "Мужчины"],
      ["other", "Другое"],
      [null, "Не указан"],
      ["unknown", "Не указан"],
    ];
    for (const [gender, expected] of cases) {
      const base = matchItem();
      const person = matchToPerson({
        ...base,
        profile: { ...base.profile, gender, goal: "custom-goal" },
      });
      expect(person.gender).toBe(expected);
      expect(person.goal).toBe("custom-goal");
    }
    expect(goalLabels.relationships).toBe("Серьёзные отношения");
    expect(goalLabels.friends).toBe("Дружба");
    expect(goalLabels.interests).toBe("Общение и интересы");
  });

  it("циклически выбирает цвет аватара по индексу", () => {
    const colors = [0, 1, 2, 3, 4, 5, 10].map((index) => matchToPerson(matchItem(), index).color);
    expect(colors).toEqual([
      "var(--avatar-1)",
      "var(--avatar-2)",
      "var(--avatar-3)",
      "var(--avatar-4)",
      "var(--avatar-5)",
      "var(--avatar-1)",
      "var(--avatar-1)",
    ]);
  });
});
