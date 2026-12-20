import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Auth } from "./Auth";
import { callsTo, fail, ok, referenceData, stubFetch, yearsAgoDate } from "../test/helpers";

function renderAuth(mode: "login" | "register") {
  return render(
    <MemoryRouter
      initialEntries={[mode === "register" ? "/register" : "/login"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/register" element={<Auth mode="register" />} />
        <Route path="/app" element={<p>Экран приложения</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function dottedFromIso(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}.${month}.${year}`;
}

function fillRegister(birth: string) {
  fireEvent.change(screen.getByLabelText(/Имя/), { target: { value: "Анна" } });
  fireEvent.change(screen.getByLabelText(/Электронная почта/), {
    target: { value: "anna@example.com" },
  });
  fireEvent.change(screen.getByPlaceholderText("дд/мм/гггг"), { target: { value: birth } });
  fireEvent.change(screen.getByLabelText(/Пол/), { target: { value: "female" } });
  fireEvent.change(screen.getByLabelText(/Кого ищу/), { target: { value: "women" } });
  fireEvent.change(screen.getByLabelText(/Цель знакомства/), { target: { value: "friends" } });
  fireEvent.change(screen.getByLabelText(/Пароль/), { target: { value: "long-password" } });
}

function registerPostBody(fetchMock: ReturnType<typeof stubFetch>): Record<string, unknown> {
  const call = fetchMock.mock.calls.find(([input]) => String(input).includes("/auth/register"));
  if (!call) throw new Error("register POST not found");
  return JSON.parse(String((call[1] as RequestInit).body)) as Record<string, unknown>;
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

  it("requires an email before submitting login", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderAuth("login");

    fireEvent.change(screen.getByLabelText(/Пароль/), { target: { value: "long-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Укажите электронную почту.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["anna@mysite", "anna.mysite.ru", "@mysite.ru", "anna@.ru", "anna@mysite."])(
    "rejects implausible email %j without a request",
    async (email) => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      renderAuth("login");

      fireEvent.change(screen.getByLabelText(/Электронная почта/), { target: { value: email } });
      fireEvent.change(screen.getByLabelText(/Пароль/), { target: { value: "long-password" } });
      fireEvent.click(screen.getByRole("button", { name: "Войти" }));

      expect(await screen.findByRole("alert")).toHaveTextContent("Проверьте адрес");
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("navigates to /app after a successful login and never loads the reference", async () => {
    const fetchMock = stubFetch([
      ["/auth/login", ok({ token: "t", user: { id: 1, email: "a@b.ru", name: "Анна" } })],
    ]);
    renderAuth("login");

    fireEvent.change(screen.getByLabelText(/Электронная почта/), {
      target: { value: "anna@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Пароль/), { target: { value: "long-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByText("Экран приложения")).toBeInTheDocument();
    expect(callsTo(fetchMock, "/reference")).toBe(0);
    expect(callsTo(fetchMock, "/auth/login")).toBe(1);
  });

  it("shows the server message on login rate limiting", async () => {
    stubFetch([["/auth/login", fail(429, "RATE_LIMITED", "Слишком много попыток входа")]]);
    renderAuth("login");

    fireEvent.change(screen.getByLabelText(/Электронная почта/), {
      target: { value: "anna@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Пароль/), { target: { value: "long-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Слишком много попыток входа");
  });

  it("shows a generic message when the server cannot be reached on login", async () => {
    stubFetch([["/auth/login", () => Promise.reject(new TypeError("Failed to fetch"))]]);
    renderAuth("login");

    fireEvent.change(screen.getByLabelText(/Электронная почта/), {
      target: { value: "anna@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Пароль/), { target: { value: "long-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось связаться с сервером");
  });

  it("disables the submit button while login is pending", async () => {
    stubFetch([["/auth/login", new Promise(() => undefined)]]);
    renderAuth("login");

    fireEvent.change(screen.getByLabelText(/Электронная почта/), {
      target: { value: "anna@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Пароль/), { target: { value: "long-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Подождите…" })).toBeDisabled());
  });

  it("renders register-only fields in register mode and hides them in login mode", async () => {
    stubFetch([["/reference", ok(referenceData)]]);
    renderAuth("register");

    expect(screen.getByRole("heading", { name: "Создайте профиль" })).toBeInTheDocument();
    for (const label of [
      "Имя",
      "Телефон",
      "Дата рождения",
      "Пол",
      "Кого ищу",
      "Цель знакомства",
      "Город",
      "Короткая цитата",
      "Пароль",
    ]) {
      expect(screen.getByLabelText(new RegExp(label))).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "Войти" })).toHaveAttribute("href", "/login");
    // cities from the reference appear as options
    await waitFor(() => expect(screen.getByRole("option", { name: "Казань" })).toBeInTheDocument());
  });

  it("renders the login heading and a create-account link in login mode", () => {
    renderAuth("login");
    expect(screen.getByRole("heading", { name: "С возвращением" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Имя")).toBeNull();
    expect(screen.queryByPlaceholderText("дд.мм.гггг")).toBeNull();
    expect(screen.getByRole("link", { name: "Создать" })).toHaveAttribute("href", "/register");
    expect(screen.getByRole("link", { name: "На главную" })).toHaveAttribute("href", "/");
  });

  it("registers with normalised birth date and phone and navigates to /app", async () => {
    const fetchMock = stubFetch([
      [
        "/auth/register",
        ok({ token: "t", user: { id: 2, email: "anna@example.com", name: "Анна" } }),
      ],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    await screen.findByRole("option", { name: "Москва" });

    fillRegister(dottedFromIso(yearsAgoDate(30)));
    fireEvent.change(screen.getByLabelText(/Телефон/), { target: { value: "8 (999) 000-00-00" } });
    fireEvent.change(screen.getByLabelText(/Пол/), { target: { value: "female" } });
    fireEvent.change(screen.getByLabelText(/Кого ищу/), { target: { value: "women" } });
    fireEvent.change(screen.getByLabelText(/Цель знакомства/), { target: { value: "friends" } });
    fireEvent.change(screen.getByLabelText(/Город/), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText(/Короткая цитата/), {
      target: { value: "Моя цитата" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByText("Экран приложения")).toBeInTheDocument();
    expect(registerPostBody(fetchMock)).toEqual({
      email: "anna@example.com",
      password: "long-password",
      name: "Анна",
      birth_date: yearsAgoDate(30),
      phone: "+79990000000",
      gender: "female",
      city_id: 2,
      looking_for: "women",
      goal: "friends",
      quote: "Моя цитата",
    });
  });

  it("registers with an ISO birth date and omits an empty phone", async () => {
    const fetchMock = stubFetch([
      [
        "/auth/register",
        ok({ token: "t", user: { id: 2, email: "anna@example.com", name: "Анна" } }),
      ],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    fillRegister(yearsAgoDate(25));
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByText("Экран приложения")).toBeInTheDocument();
    const body = registerPostBody(fetchMock);
    expect(body.birth_date).toBe(yearsAgoDate(25));
    expect(body).not.toHaveProperty("phone");
    expect(body).not.toHaveProperty("city_id");
  });

  it("keeps an unrecognised phone format as typed", async () => {
    const fetchMock = stubFetch([
      [
        "/auth/register",
        ok({ token: "t", user: { id: 2, email: "anna@example.com", name: "Анна" } }),
      ],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    fillRegister(dottedFromIso(yearsAgoDate(30)));
    fireEvent.change(screen.getByLabelText(/Телефон/), { target: { value: "12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByText("Экран приложения")).toBeInTheDocument();
    expect(registerPostBody(fetchMock).phone).toBe("12345");
  });

  it.each([18, 100])("accepts the exact %i-year age boundary", async (age) => {
    const fetchMock = stubFetch([
      [
        "/auth/register",
        ok({ token: "t", user: { id: 2, email: "anna@example.com", name: "Анна" } }),
      ],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    fillRegister(dottedFromIso(yearsAgoDate(age)));
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByText("Экран приложения")).toBeInTheDocument();
    expect(callsTo(fetchMock, "/auth/register")).toBe(1);
  });

  it("shows the server message when registration is rejected", async () => {
    stubFetch([
      ["/auth/register", fail(409, "EMAIL_TAKEN", "Почта уже занята")],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    fillRegister(dottedFromIso(yearsAgoDate(30)));
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Почта уже занята");
  });

  it("shows a generic message when registration fails without a response", async () => {
    stubFetch([
      ["/auth/register", () => Promise.reject(new TypeError("Failed to fetch"))],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    fillRegister(dottedFromIso(yearsAgoDate(30)));
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось связаться с сервером");
  });

  it("still submits registration when the reference fails to load", async () => {
    const fetchMock = stubFetch([
      [
        "/auth/register",
        ok({ token: "t", user: { id: 2, email: "anna@example.com", name: "Анна" } }),
      ],
      ["/reference", fail(500, "INTERNAL", "boom")],
    ]);
    renderAuth("register");
    fillRegister(dottedFromIso(yearsAgoDate(30)));
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByText("Экран приложения")).toBeInTheDocument();
    expect(registerPostBody(fetchMock)).not.toHaveProperty("city_id");
  });

  it("requires a name for registration before any register request", async () => {
    const fetchMock = stubFetch([
      ["/auth/register", ok({})],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    fireEvent.change(screen.getByLabelText(/Электронная почта/), {
      target: { value: "anna@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("дд/мм/гггг"), {
      target: { value: dottedFromIso(yearsAgoDate(30)) },
    });
    fireEvent.change(screen.getByLabelText(/Пароль/), { target: { value: "long-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Укажите имя.");
    expect(callsTo(fetchMock, "/auth/register")).toBe(0);
  });

  it("requires a birth date for registration", async () => {
    const fetchMock = stubFetch([
      ["/auth/register", ok({})],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    fireEvent.change(screen.getByLabelText(/Имя/), { target: { value: "Анна" } });
    fireEvent.change(screen.getByLabelText(/Электронная почта/), {
      target: { value: "anna@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Пароль/), { target: { value: "long-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Укажите дату рождения.");
    expect(callsTo(fetchMock, "/auth/register")).toBe(0);
  });

  it("rejects a birth date in an unsupported format", async () => {
    const fetchMock = stubFetch([
      ["/auth/register", ok({})],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    fillRegister("15/05/95");
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("формате дд/мм/гггг");
    expect(callsTo(fetchMock, "/auth/register")).toBe(0);
  });

  it("rejects a non-existent calendar date", async () => {
    const fetchMock = stubFetch([
      ["/auth/register", ok({})],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    fillRegister("31.02.1995");
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("такого дня не существует");
    expect(callsTo(fetchMock, "/auth/register")).toBe(0);
  });

  it("rejects an age over 100 years", async () => {
    const fetchMock = stubFetch([
      ["/auth/register", ok({})],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    fillRegister(dottedFromIso(yearsAgoDate(101)));
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("от 18 до 100 лет");
    expect(callsTo(fetchMock, "/auth/register")).toBe(0);
  });

  it("rejects one day younger than 18 (boundary day check)", async () => {
    const fetchMock = stubFetch([
      ["/auth/register", ok({})],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");

    const today = new Date();
    const dayBefore18 = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate() + 1);
    const iso = `${dayBefore18.getFullYear()}-${String(dayBefore18.getMonth() + 1).padStart(2, "0")}-${String(dayBefore18.getDate()).padStart(2, "0")}`;
    fillRegister(dottedFromIso(iso));
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("от 18 до 100 лет");
    expect(callsTo(fetchMock, "/auth/register")).toBe(0);
  });

  it("rejects one day older than 100 (boundary day check)", async () => {
    const fetchMock = stubFetch([
      ["/auth/register", ok({})],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");

    const today = new Date();
    const dayAfter100 = new Date(today.getFullYear() - 100, today.getMonth(), today.getDate() - 1);
    const iso = `${dayAfter100.getFullYear()}-${String(dayAfter100.getMonth() + 1).padStart(2, "0")}-${String(dayAfter100.getDate()).padStart(2, "0")}`;
    fillRegister(dottedFromIso(iso));
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("от 18 до 100 лет");
    expect(callsTo(fetchMock, "/auth/register")).toBe(0);
  });

  it("accepts exactly 18 years old on the boundary day", async () => {
    const fetchMock = stubFetch([
      [
        "/auth/register",
        ok({ token: "t", user: { id: 2, email: "anna@example.com", name: "Анна" } }),
      ],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");

    const today = new Date();
    const exactly18 = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
    const iso = `${exactly18.getFullYear()}-${String(exactly18.getMonth() + 1).padStart(2, "0")}-${String(exactly18.getDate()).padStart(2, "0")}`;
    fillRegister(dottedFromIso(iso));
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByText("Экран приложения")).toBeInTheDocument();
    expect(callsTo(fetchMock, "/auth/register")).toBe(1);
  });

  it("accepts exactly 100 years old on the boundary day", async () => {
    const fetchMock = stubFetch([
      [
        "/auth/register",
        ok({ token: "t", user: { id: 2, email: "anna@example.com", name: "Анна" } }),
      ],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");

    const today = new Date();
    const exactly100 = new Date(today.getFullYear() - 100, today.getMonth(), today.getDate());
    const iso = `${exactly100.getFullYear()}-${String(exactly100.getMonth() + 1).padStart(2, "0")}-${String(exactly100.getDate()).padStart(2, "0")}`;
    fillRegister(dottedFromIso(iso));
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByText("Экран приложения")).toBeInTheDocument();
    expect(callsTo(fetchMock, "/auth/register")).toBe(1);
  });

  it("toggles password visibility", () => {
    renderAuth("login");
    const password = screen.getByPlaceholderText("Не менее 8 символов");
    expect(password).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: "Показать пароль" }));
    expect(password).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Скрыть пароль" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Скрыть пароль" }));
    expect(password).toHaveAttribute("type", "password");
  });

  it("syncs the hidden native date input with the masked birth field", async () => {
    stubFetch([["/reference", ok(referenceData)]]);
    const { container } = renderAuth("register");

    const birth = yearsAgoDate(30);
    fireEvent.change(screen.getByPlaceholderText("дд/мм/гггг"), {
      target: { value: dottedFromIso(birth) },
    });
    // masked display uses slashes
    expect(screen.getByPlaceholderText("дд/мм/гггг")).toHaveValue(
      dottedFromIso(birth).replaceAll(".", "/"),
    );

    const hiddenDate = container.querySelector("input[type='date']");
    expect(hiddenDate).not.toBeNull();
    expect(hiddenDate).toHaveValue(birth);
    expect(hiddenDate).toHaveAttribute("min", yearsAgoDate(100));
    expect(hiddenDate).toHaveAttribute("max", yearsAgoDate(18));
  });

  it("opens the calendar picker without throwing in jsdom", () => {
    stubFetch([["/reference", ok(referenceData)]]);
    renderAuth("register");

    const button = screen.getByRole("button", { name: "Выбрать дату в календаре" });
    expect(document.activeElement).not.toBe(button);
    fireEvent.click(button);
  });

  it("rejects registration without a selected gender", async () => {
    const fetchMock = stubFetch([
      ["/auth/register", ok({})],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    // fill everything except gender/looking_for/goal selects
    fireEvent.change(screen.getByLabelText(/Имя/), { target: { value: "Анна" } });
    fireEvent.change(screen.getByLabelText(/Электронная почта/), {
      target: { value: "anna@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("дд/мм/гггг"), {
      target: { value: dottedFromIso(yearsAgoDate(30)) },
    });
    fireEvent.change(screen.getByLabelText(/Пароль/), { target: { value: "long-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Выберите пол.");
    expect(callsTo(fetchMock, "/auth/register")).toBe(0);
  });

  it("rejects registration without a looking-for choice", async () => {
    const fetchMock = stubFetch([
      ["/auth/register", ok({})],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    fillRegister(dottedFromIso(yearsAgoDate(30)));
    fireEvent.change(screen.getByLabelText(/Кого ищу/), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Укажите, кого вы ищете.");
    expect(callsTo(fetchMock, "/auth/register")).toBe(0);
  });

  it("rejects registration without a goal", async () => {
    const fetchMock = stubFetch([
      ["/auth/register", ok({})],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    fillRegister(dottedFromIso(yearsAgoDate(30)));
    fireEvent.change(screen.getByLabelText(/Цель знакомства/), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Выберите цель знакомства.");
    expect(callsTo(fetchMock, "/auth/register")).toBe(0);
  });

  it("rejects registration without a city once cities are loaded", async () => {
    const fetchMock = stubFetch([
      ["/auth/register", ok({})],
      ["/reference", ok(referenceData)],
    ]);
    renderAuth("register");
    await screen.findByRole("option", { name: "Москва" });

    fillRegister(dottedFromIso(yearsAgoDate(30)));
    fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Выберите город.");
    expect(callsTo(fetchMock, "/auth/register")).toBe(0);
  });

  it("paginates register fields when only two fit the slot height", async () => {
    stubFetch([["/reference", ok(referenceData)]]);

    class MockResizeObserver {
      constructor(private callback: () => void) {}
      observe() {
        this.callback();
      }
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", MockResizeObserver);
    const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight");
    Object.defineProperty(HTMLElement.prototype, "clientHeight", {
      configurable: true,
      get: () => 170,
    });

    try {
      renderAuth("register");

      // first page: name + email, pager shows 1 / 5
      expect(screen.getByLabelText(/Имя/)).toBeInTheDocument();
      expect(screen.getByRole("navigation", { name: "Страницы формы" })).toBeInTheDocument();
      expect(screen.getByText("1 / 5")).toBeInTheDocument();
      expect(screen.queryByPlaceholderText("дд/мм/гггг")).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Далее" }));
      expect(screen.getByPlaceholderText("дд/мм/гггг")).toBeInTheDocument();
      expect(screen.queryByLabelText(/Имя/)).toBeNull();
      expect(screen.getByText("2 / 5")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Страница 5 из 5" }));
      expect(screen.getByPlaceholderText("Не менее 8 символов")).toBeInTheDocument();
      expect(screen.getByText("5 / 5")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Назад" }));
      expect(screen.getByText("4 / 5")).toBeInTheDocument();

      // submitting with an empty name jumps back to the first page
      fireEvent.click(screen.getByRole("button", { name: "Создать профиль" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("Укажите имя.");
      expect(screen.getByLabelText(/Имя/)).toBeInTheDocument();
      expect(screen.getByText("1 / 5")).toBeInTheDocument();
    } finally {
      if (heightDescriptor) {
        Object.defineProperty(HTMLElement.prototype, "clientHeight", heightDescriptor);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "clientHeight");
      }
      vi.unstubAllGlobals();
    }
  });
});
