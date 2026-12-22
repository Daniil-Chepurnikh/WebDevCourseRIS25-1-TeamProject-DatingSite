import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Me, Reference } from "../api";
import { fileToWebp } from "../photos";
import { Profile } from "./Profile";

vi.mock("../photos", () => ({
  fileToWebp: vi.fn(async () => new File(["webp-bytes"], "photo.webp", { type: "image/webp" })),
}));

const reference: Reference = {
  cities: [
    { id: 1, name_ru: "Москва", name_en: "Moscow" },
    { id: 3, name_ru: "Казань", name_en: "Kazan" },
  ],
  interests: [
    { id: 3, name_ru: "Музыка", name_en: "Music" },
    { id: 5, name_ru: "Книги", name_en: "Books" },
  ],
};

const savedUser: Me = {
  id: 7,
  email: "anna@example.com",
  name: "Анна",
  birth_date: "1996-05-15",
  phone: "+79991234567",
  gender: "female",
  goal: "friends",
  about: "Исходное описание",
  quote: "Исходная цитата",
  zodiac: "Телец",
  looking_for: "men",
  photo_url: "https://example.test/old-photo.png",
  is_hidden: false,
  accept_cupid_arrows: true,
  city: { id: 1, name_ru: "Москва", name_en: "Moscow" },
  interests: [{ id: 3, name_ru: "Музыка", name_en: "Music" }],
};

function okResponse(data: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  } as Response;
}

function errorResponse(status: number, code: string, message: string): Response {
  return okResponse({ error: { code, message } }, status);
}

interface FetchCall {
  url: string;
  method: string;
  body: unknown;
}

function installFetch(
  options: {
    me?: Me;
    reference?: Reference;
    patch?: (body: Record<string, unknown>) => Response | Promise<Response>;
    photo?: (blob: Blob) => Response | Promise<Response>;
  } = {},
) {
  const calls: FetchCall[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body =
      typeof init?.body === "string" && init.body.length > 0
        ? (JSON.parse(init.body) as unknown)
        : init?.body;
    calls.push({ url, method, body });

    if (url === "/api/reference") return okResponse(options.reference ?? reference);
    if (url === "/api/me" && method === "GET") return okResponse(options.me ?? savedUser);
    if (url === "/api/me/photo" && method === "POST") {
      if (!options.photo) {
        return okResponse({
          ...(options.me ?? savedUser),
          photo_url: "/api/photos/7",
        });
      }
      return options.photo(body as Blob);
    }
    if (url === "/api/me" && method === "PATCH") {
      if (!options.patch) throw new Error("Unexpected PATCH /api/me");
      return options.patch(body as Record<string, unknown>);
    }
    throw new Error(`Unexpected request: ${method} ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, calls };
}

function patchCalls(calls: FetchCall[]) {
  return calls.filter((call) => call.method === "PATCH" && call.url === "/api/me");
}

async function renderProfile() {
  render(<Profile />);
  expect(await screen.findByRole("heading", { name: "Анна, 30" })).toBeInTheDocument();
}

describe("Profile", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 5, 1, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("загружает и отображает сохранённые данные профиля", async () => {
    installFetch();
    await renderProfile();

    expect(screen.getByText("Исходное описание")).toBeInTheDocument();
    expect(screen.getAllByText("«Исходная цитата»").length).toBeGreaterThan(0);
    expect(screen.getByText("Мужчин")).toBeInTheDocument();
    expect(screen.getByText("Дружба")).toBeInTheDocument();
    expect(screen.getByText("Москва · Телец")).toBeInTheDocument();
    expect(screen.getByText("Музыка")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Ваше фото" })).toHaveAttribute(
      "src",
      "https://example.test/old-photo.png",
    );
    expect(screen.queryByText("Фото подтверждено")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "О себе" })).not.toBeInTheDocument();
  });

  it("загружает фото в WebP на сервер, отправляет PATCH с изменёнными полями и обновляет просмотр", async () => {
    const createObjectURL = vi.fn(() => "blob:new-photo");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL });
    let resolvePatch: ((response: Response) => void) | undefined;
    const { calls } = installFetch({
      photo: () => okResponse({ ...savedUser, photo_url: "/api/photos/7" }),
      patch: () =>
        new Promise<Response>((resolve) => {
          resolvePatch = resolve;
        }),
    });
    await renderProfile();

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
    fireEvent.change(screen.getByRole("textbox", { name: "О себе" }), {
      target: { value: "Новое описание" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Короткая цитата" }), {
      target: { value: "Новая цитата" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Кого ищу" }), {
      target: { value: "women" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Цель знакомства" }), {
      target: { value: "relationships" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Город" }), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Музыка/ }));
    fireEvent.click(screen.getByRole("button", { name: /Книги/ }));
    const file = new File(["photo"], "photo.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Изменить фото"), {
      target: { files: [file] },
    });

    await waitFor(() => {
      expect(screen.getByRole("img", { name: "Ваше фото" })).toHaveAttribute(
        "src",
        "blob:new-photo",
      );
    });
    const webpBlob = await vi.mocked(fileToWebp).mock.results[0]?.value;
    expect(createObjectURL).toHaveBeenCalledWith(webpBlob);
    expect(vi.mocked(fileToWebp)).toHaveBeenCalledWith(file);

    fireEvent.click(screen.getByRole("button", { name: /Сохранить/ }));

    expect(screen.getByRole("button", { name: /Сохранение/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Отмена" })).toBeDisabled();
    const photoUpload = calls.find((call) => call.url === "/api/me/photo");
    expect(photoUpload?.method).toBe("POST");
    expect((photoUpload?.body as Blob | undefined)?.type).toBe("image/webp");
    await waitFor(() => expect(patchCalls(calls)).toHaveLength(1));
    expect(patchCalls(calls)[0]?.body).toEqual({
      about: "Новое описание",
      quote: "Новая цитата",
      looking_for: "women",
      goal: "relationships",
      city_id: 3,
      interest_ids: [5],
    });

    const updated: Me = {
      ...savedUser,
      about: "Новое описание",
      quote: "Новая цитата",
      looking_for: "women",
      goal: "relationships",
      city: { id: 3, name_ru: "Казань", name_en: "Kazan" },
      interests: [{ id: 5, name_ru: "Книги", name_en: "Books" }],
      photo_url: "/api/photos/7",
    };
    expect(resolvePatch).toBeTypeOf("function");
    resolvePatch?.(okResponse(updated));

    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    expect(screen.getByRole("img", { name: "Ваше фото" })).toHaveAttribute("src", "/api/photos/7");
    expect(await screen.findByText("Новое описание")).toBeInTheDocument();
    expect(screen.getAllByText("«Новая цитата»").length).toBeGreaterThan(0);
    expect(screen.getByText("Женщин")).toBeInTheDocument();
    expect(screen.getByText("Серьёзные отношения")).toBeInTheDocument();
    expect(screen.getByText("Казань · Телец")).toBeInTheDocument();
    expect(screen.getByText("Книги")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "О себе" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Редактировать" })).toBeEnabled();
  });

  it("«Отмена» восстанавливает сохранённые значения и не отправляет PATCH", async () => {
    const { calls } = installFetch();
    await renderProfile();

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
    fireEvent.change(screen.getByRole("textbox", { name: "О себе" }), {
      target: { value: "Несохранённое описание" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Короткая цитата" }), {
      target: { value: "Несохранённая цитата" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Кого ищу" }), {
      target: { value: "women" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Цель знакомства" }), {
      target: { value: "interests" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Город" }), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Музыка/ }));
    fireEvent.click(screen.getByRole("button", { name: /Книги/ }));

    fireEvent.click(screen.getByRole("button", { name: "Отмена" }));

    expect(screen.queryByRole("textbox", { name: "О себе" })).not.toBeInTheDocument();
    expect(screen.getByText("Исходное описание")).toBeInTheDocument();
    expect(screen.getAllByText("«Исходная цитата»").length).toBeGreaterThan(0);
    expect(screen.getByText("Мужчин")).toBeInTheDocument();
    expect(screen.getByText("Дружба")).toBeInTheDocument();
    expect(screen.getByText("Москва · Телец")).toBeInTheDocument();
    expect(screen.getByText("Музыка")).toBeInTheDocument();
    expect(screen.queryByText("Книги")).not.toBeInTheDocument();
    expect(screen.queryByText("Несохранённое описание")).not.toBeInTheDocument();
    expect(patchCalls(calls)).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));

    expect(screen.getByRole("textbox", { name: "О себе" })).toHaveValue("Исходное описание");
    expect(screen.getByRole("textbox", { name: "Короткая цитата" })).toHaveValue("Исходная цитата");
    expect(screen.getByRole("combobox", { name: "Кого ищу" })).toHaveValue("men");
    expect(screen.getByRole("combobox", { name: "Цель знакомства" })).toHaveValue("friends");
    expect(screen.getByRole("combobox", { name: "Город" })).toHaveValue("1");
    expect(screen.getByRole("button", { name: "Музыка ✓" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Книги +" })).toBeInTheDocument();
    expect(patchCalls(calls)).toHaveLength(0);
  });

  it("показывает ошибку сохранения, сохраняет введённые данные и позволяет повторить запрос", async () => {
    let attempt = 0;
    const { calls } = installFetch({
      patch: (body) => {
        attempt += 1;
        if (attempt === 1) {
          return errorResponse(500, "INTERNAL", "Временная ошибка сохранения");
        }
        return okResponse({
          ...savedUser,
          about: body.about,
          quote: body.quote,
        });
      },
    });
    await renderProfile();

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
    fireEvent.change(screen.getByRole("textbox", { name: "О себе" }), {
      target: { value: "Текст после ошибки" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Сохранить/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Временная ошибка сохранения");
    expect(screen.getByRole("textbox", { name: "О себе" })).toHaveValue("Текст после ошибки");
    expect(patchCalls(calls)).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: /Сохранить/ }));

    await waitFor(() => expect(patchCalls(calls)).toHaveLength(2));
    expect(await screen.findByText("Текст после ошибки")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "О себе" })).not.toBeInTheDocument();
    expect(patchCalls(calls)).toHaveLength(2);
  });

  it("очищает необязательные поля и отправляет null вместо пустых строк", async () => {
    const { calls } = installFetch({
      patch: (body) =>
        okResponse({
          ...savedUser,
          about: body.about,
          quote: body.quote,
          goal: body.goal,
          city: null,
          interests: [],
        }),
    });
    await renderProfile();

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
    fireEvent.change(screen.getByRole("textbox", { name: "О себе" }), {
      target: { value: "" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Короткая цитата" }), {
      target: { value: "" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Цель знакомства" }), {
      target: { value: "" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Город" }), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Музыка ✓" }));

    fireEvent.click(screen.getByRole("button", { name: /Сохранить/ }));

    await waitFor(() => expect(patchCalls(calls)).toHaveLength(1));
    expect(patchCalls(calls)[0]?.body).toEqual({
      about: null,
      quote: null,
      looking_for: "men",
      goal: null,
      city_id: null,
      interest_ids: [],
    });
    expect(screen.getByText("Информация о себе пока не указана")).toBeInTheDocument();
    expect(screen.getByText("Цитата не указана")).toBeInTheDocument();
    expect(screen.getByText("Не указана")).toBeInTheDocument();
    expect(screen.getByText("Город не указан · Телец")).toBeInTheDocument();
    expect(screen.getByText("Интересы не указаны")).toBeInTheDocument();
  });

  it("показывает ошибку загрузки, если профиль недоступен", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/reference") return okResponse(reference);
      if (url === "/api/me") return errorResponse(401, "UNAUTHORIZED", "Требуется авторизация");
      throw new Error(`Unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<Profile />);

    expect(await screen.findByText("Не удалось загрузить профиль")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Анна/ })).not.toBeInTheDocument();
  });
});
