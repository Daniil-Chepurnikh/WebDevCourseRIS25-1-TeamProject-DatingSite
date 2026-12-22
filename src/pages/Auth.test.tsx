import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Auth } from "./Auth";

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function renderAuthWithRoutes(mode: "login" | "register", initialPath = `/${mode}`) {
  return render(
    <MemoryRouter
      initialEntries={[initialPath]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path={initialPath} element={<Auth mode={mode} />} />
        <Route path="/app" element={<div>Приложение открыто</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

function fillLoginForm(email: string, password: string) {
  fireEvent.change(screen.getByLabelText(/Электронная почта/), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText(/Пароль/), {
    target: { value: password },
  });
}

function fillRequiredRegistration() {
  fireEvent.change(screen.getByLabelText(/Имя/), { target: { value: "Анна" } });
  fireEvent.change(screen.getByLabelText(/Электронная почта/), {
    target: { value: "anna@example.com" },
  });
  fireEvent.change(screen.getByPlaceholderText("дд/мм/гггг"), {
    target: { value: "15/05/1995" },
  });
  fireEvent.change(screen.getByLabelText(/^Пол/), { target: { value: "female" } });
  fireEvent.change(screen.getByLabelText(/Кого ищу/), { target: { value: "all" } });
  fireEvent.change(screen.getByLabelText(/Цель знакомства/), { target: { value: "friends" } });
  fireEvent.change(screen.getByLabelText(/Пароль/), { target: { value: "password123" } });
}

describe("Auth flows", () => {
  it("shows a safe message when the server rejects credentials", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({
        error: { code: "INVALID_CREDENTIALS", message: "Internal account detail" },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Auth mode="login" />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Электронная почта/), {
      target: { value: "person@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Пароль/), {
      target: { value: "correct-horse" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Неверная почта или пароль");
    expect(screen.queryByText("Internal account detail")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("rejects a short password before making an API request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Auth mode="login" />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Электронная почта/), {
      target: { value: "person@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Пароль/), {
      target: { value: "short" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Пароль должен быть не короче 8 символов",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects underage registration before submitting it", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ cities: [], interests: [] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Auth mode="register" />
      </MemoryRouter>,
    );

    const underageBirthDate = new Date();
    underageBirthDate.setFullYear(underageBirthDate.getFullYear() - 17);
    const birthDate = [
      String(underageBirthDate.getDate()).padStart(2, "0"),
      String(underageBirthDate.getMonth() + 1).padStart(2, "0"),
      underageBirthDate.getFullYear(),
    ].join("/");

    fireEvent.change(screen.getByLabelText(/Имя/), { target: { value: "Анна" } });
    fireEvent.change(screen.getByLabelText(/Электронная почта/), {
      target: { value: "anna@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("дд/мм/гггг"), {
      target: { value: birthDate },
    });
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("от 18 до 100 лет");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("успешно входит: отправляет JSON, переходит в /app и ничего не пишет в localStorage", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        token: "token-value",
        user: { id: 1, email: "person@example.com", name: "Человек" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const setItem = vi.spyOn(Storage.prototype, "setItem");

    renderAuthWithRoutes("login");
    fillLoginForm("  person@example.com  ", "correct-horse");
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByText("Приложение открыто")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/auth/login");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(JSON.parse(String(init.body))).toEqual({
      email: "person@example.com",
      password: "correct-horse",
    });
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });

  it("не отправляет вход при некорректной почте", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    renderAuthWithRoutes("login");
    fillLoginForm("person.example.com", "correct-horse");
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "должен содержать @ и домен с точкой",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("показывает общее сообщение при сетевой ошибке входа", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", fetchMock);

    renderAuthWithRoutes("login");
    fillLoginForm("person@example.com", "correct-horse");
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось связаться с сервером");
    expect(screen.queryByText("Приложение открыто")).not.toBeInTheDocument();
  });

  it("показывает сообщение сервера при ограничении частоты входа", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Слишком много попыток. Попробуйте позже.",
          },
        },
        429,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    renderAuthWithRoutes("login");
    fillLoginForm("person@example.com", "correct-horse");
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Слишком много попыток. Попробуйте позже.",
    );
    expect(screen.queryByText("Неверная почта или пароль")).not.toBeInTheDocument();
  });

  it("регистрирует пользователя: нормализует поля и отправляет ожидаемый payload", async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url === "/api/reference") {
        return jsonResponse({
          cities: [{ id: 2, name_ru: "Санкт-Петербург", name_en: "Saint Petersburg" }],
          interests: [],
        });
      }
      if (url === "/api/auth/register") {
        return jsonResponse(
          { token: "token-value", user: { id: 1, email: "anna@example.com", name: "Анна" } },
          201,
        );
      }
      throw new Error(`unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    const setItem = vi.spyOn(Storage.prototype, "setItem");

    renderAuthWithRoutes("register");
    expect(await screen.findByRole("option", { name: "Санкт-Петербург" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Имя/), { target: { value: "  Анна  " } });
    fireEvent.change(screen.getByLabelText(/Электронная почта/), {
      target: { value: "  anna@example.com  " },
    });
    fireEvent.change(screen.getByPlaceholderText("дд/мм/гггг"), {
      target: { value: "01.01.1990" },
    });
    fireEvent.change(screen.getByLabelText(/Телефон/), {
      target: { value: "8 (999) 123-45-67" },
    });
    fireEvent.change(screen.getByLabelText(/^Пол/), { target: { value: "female" } });
    fireEvent.change(screen.getByLabelText(/Кого ищу/), { target: { value: "men" } });
    fireEvent.change(screen.getByLabelText(/Цель знакомства/), { target: { value: "friends" } });
    fireEvent.change(screen.getByLabelText(/Город/), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText(/Короткая цитата/), {
      target: { value: "  Будь собой  " },
    });
    fireEvent.change(screen.getByLabelText(/Пароль/), { target: { value: "password123" } });
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByText("Приложение открыто")).toBeInTheDocument();
    const registerCall = fetchMock.mock.calls.find(([url]) => url === "/api/auth/register");
    if (!registerCall) throw new Error("register request was not sent");
    const init = registerCall[1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(JSON.parse(String(init.body))).toEqual({
      email: "anna@example.com",
      password: "password123",
      name: "Анна",
      birth_date: "1990-01-01",
      phone: "+79991234567",
      gender: "female",
      city_id: 2,
      looking_for: "men",
      goal: "friends",
      quote: "Будь собой",
    });
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });

  it("минимальная регистрация не отправляет пустые необязательные поля", async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url === "/api/reference") {
        return jsonResponse({ cities: [], interests: [] });
      }
      if (url === "/api/auth/register") {
        return jsonResponse(
          { token: "token-value", user: { id: 1, email: "anna@example.com", name: "Анна" } },
          201,
        );
      }
      throw new Error(`unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    renderAuthWithRoutes("register");
    fillRequiredRegistration();
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByText("Приложение открыто")).toBeInTheDocument();
    const registerCall = fetchMock.mock.calls.find(([url]) => url === "/api/auth/register");
    if (!registerCall) throw new Error("register request was not sent");
    const payload = JSON.parse(String((registerCall[1] as RequestInit).body)) as Record<
      string,
      unknown
    >;
    expect(payload).toEqual({
      email: "anna@example.com",
      password: "password123",
      name: "Анна",
      birth_date: "1995-05-15",
      gender: "female",
      looking_for: "all",
      goal: "friends",
    });
    expect(payload).not.toHaveProperty("phone");
    expect(payload).not.toHaveProperty("city_id");
    expect(payload).not.toHaveProperty("quote");
  });

  it("проверяет обязательные поля и формат даты до отправки регистрации", async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url === "/api/reference") {
        return jsonResponse({
          cities: [{ id: 2, name_ru: "Санкт-Петербург", name_en: "Saint Petersburg" }],
          interests: [],
        });
      }
      throw new Error(`unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    renderAuthWithRoutes("register");
    await screen.findByRole("option", { name: "Санкт-Петербург" });
    fillRequiredRegistration();
    fireEvent.change(screen.getByLabelText(/Город/), { target: { value: "2" } });

    const clickSubmit = () =>
      fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));
    const emailInput = () => screen.getByLabelText(/Электронная почта/);
    const birthInput = () => screen.getByPlaceholderText("дд/мм/гггг");

    fireEvent.change(emailInput(), { target: { value: "anna.example.com" } });
    clickSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "должен содержать @ и домен с точкой",
    );

    fireEvent.change(emailInput(), { target: { value: "anna@example.com" } });
    fireEvent.change(birthInput(), { target: { value: "31/02/2000" } });
    clickSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent("такого дня не существует");

    fireEvent.change(birthInput(), { target: { value: "15/05/1995" } });
    fireEvent.change(screen.getByLabelText(/^Пол/), { target: { value: "" } });
    clickSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Выберите пол.");

    fireEvent.change(screen.getByLabelText(/^Пол/), { target: { value: "female" } });
    fireEvent.change(screen.getByLabelText(/Кого ищу/), { target: { value: "" } });
    clickSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Укажите, кого вы ищете.");

    fireEvent.change(screen.getByLabelText(/Кого ищу/), { target: { value: "all" } });
    fireEvent.change(screen.getByLabelText(/Цель знакомства/), { target: { value: "" } });
    clickSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Выберите цель знакомства.");

    fireEvent.change(screen.getByLabelText(/Цель знакомства/), { target: { value: "friends" } });
    fireEvent.change(screen.getByLabelText(/Город/), { target: { value: "" } });
    clickSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Выберите город.");

    fireEvent.change(screen.getByLabelText(/Город/), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText(/Пароль/), { target: { value: "short" } });
    clickSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Пароль должен быть не короче 8 символов",
    );

    expect(fetchMock.mock.calls.filter(([url]) => url === "/api/auth/register")).toHaveLength(0);
  });

  it("показывает ошибку сервера при регистрации, разблокирует кнопку и остаётся на форме", async () => {
    let resolveRegister: ((response: Response) => void) | undefined;
    const fetchMock = vi.fn((url: string) => {
      if (url === "/api/reference") {
        return Promise.resolve(jsonResponse({ cities: [], interests: [] }));
      }
      if (url === "/api/auth/register") {
        return new Promise<Response>((resolve) => {
          resolveRegister = resolve;
        });
      }
      return Promise.reject(new Error(`unexpected request: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderAuthWithRoutes("register");
    fillRequiredRegistration();
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    const pending = await screen.findByRole("button", { name: "Подождите…" });
    expect(pending).toBeDisabled();
    await waitFor(() => expect(resolveRegister).toBeTypeOf("function"));
    expect(screen.queryByText("Приложение открыто")).not.toBeInTheDocument();

    resolveRegister?.(
      jsonResponse(
        { error: { code: "EMAIL_TAKEN", message: "Эта почта уже зарегистрирована" } },
        409,
      ),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Эта почта уже зарегистрирована");
    expect(screen.getByRole("button", { name: "Создать профиль" })).toBeEnabled();
    expect(screen.queryByText("Приложение открыто")).not.toBeInTheDocument();
  });
});
