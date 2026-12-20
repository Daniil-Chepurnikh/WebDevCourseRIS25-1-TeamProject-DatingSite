import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Settings } from "./Settings";
import { buildMe, bodyOf, callsTo, fail, ok, stubFetch } from "../test/helpers";

function renderSettings() {
  return render(
    <MemoryRouter
      initialEntries={["/app/settings"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/app/settings" element={<Settings />} />
        <Route path="/login" element={<p>Экран входа</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function switchByLabel(label: RegExp): HTMLInputElement {
  const input = screen.getByLabelText(label) as HTMLInputElement;
  return input;
}

describe("Settings", () => {
  it("initialises toggles from the loaded profile (hidden -> search off)", async () => {
    stubFetch([["/me", ok(buildMe({ is_hidden: true, accept_cupid_arrows: false }))]]);
    renderSettings();

    await waitFor(() => expect(switchByLabel(/Принимать Стрелы Купидона/)).not.toBeChecked());
    expect(switchByLabel(/Показывать профиль в поиске/)).not.toBeChecked();
    expect(screen.getByRole("heading", { level: 1, name: "Настройки" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Приватность" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Уведомления" })).toBeInTheDocument();
  });

  it("defaults toggles on when the profile is visible and accepts arrows", async () => {
    stubFetch([["/me", ok(buildMe({ is_hidden: false, accept_cupid_arrows: true }))]]);
    renderSettings();

    await waitFor(() => expect(switchByLabel(/Принимать Стрелы Купидона/)).toBeChecked());
    expect(switchByLabel(/Показывать профиль в поиске/)).toBeChecked();
  });

  it("marks unavailable settings as disabled switches", async () => {
    stubFetch([["/me", ok(buildMe())]]);
    renderSettings();
    await screen.findByText("Управляйте аккаунтом и приватностью");

    expect(switchByLabel(/Показывать мой онлайн-статус/)).toBeDisabled();
    expect(switchByLabel(/Показывать расстояние до меня/)).toBeDisabled();
    expect(switchByLabel(/Новые симпатии и совпадения/)).toBeDisabled();
    expect(switchByLabel(/Новые сообщения/)).toBeDisabled();
    expect(switchByLabel(/Принимать Стрелы Купидона/)).not.toBeDisabled();
    expect(switchByLabel(/Показывать профиль в поиске/)).not.toBeDisabled();
    for (const input of screen.getAllByRole("switch")) {
      expect(input).toHaveAttribute("aria-checked", String((input as HTMLInputElement).checked));
    }
  });

  it("saves hidden/cupide choices with PATCH /me and confirms", async () => {
    const fetchMock = stubFetch([
      [
        "/me",
        (_url: string, init?: RequestInit) =>
          init?.method === "PATCH"
            ? ok(buildMe())
            : ok(buildMe({ is_hidden: false, accept_cupid_arrows: true })),
      ],
    ]);
    renderSettings();
    await waitFor(() => expect(switchByLabel(/Принимать Стрелы Купидона/)).toBeChecked());

    fireEvent.click(switchByLabel(/Показывать профиль в поиске/));
    fireEvent.click(switchByLabel(/Принимать Стрелы Купидона/));
    fireEvent.click(screen.getByRole("button", { name: "Сохранить изменения" }));

    expect(await screen.findByText("Изменения сохранены")).toBeInTheDocument();
    const patchCall = fetchMock.mock.calls.findIndex(
      ([input, init]) => String(input).includes("/me") && (init as RequestInit)?.method === "PATCH",
    );
    expect(patchCall).toBeGreaterThanOrEqual(0);
    expect(bodyOf(fetchMock, patchCall)).toEqual({
      is_hidden: true,
      accept_cupid_arrows: false,
    });
  });

  it("shows the server message when saving fails and re-enables the button", async () => {
    stubFetch([
      [
        "/me",
        (_url: string, init?: RequestInit) =>
          init?.method === "PATCH" ? fail(500, "INTERNAL", "Сервер недоступен") : ok(buildMe()),
      ],
    ]);
    renderSettings();
    await screen.findByText("Управляйте аккаунтом и приватностью");

    const saveButton = screen.getByRole("button", { name: "Сохранить изменения" });
    fireEvent.click(saveButton);

    expect(await screen.findByText("Сервер недоступен")).toBeInTheDocument();
    expect(saveButton).not.toBeDisabled();
  });

  it("shows a status when the profile fails to load", async () => {
    stubFetch([["/me", fail(401, "UNAUTHORIZED", "Нужно войти")]]);
    renderSettings();

    expect(await screen.findByText("Нужно войти")).toBeInTheDocument();
  });

  it("logs out via POST /auth/logout and navigates to /login", async () => {
    const fetchMock = stubFetch([
      ["/auth/logout", ok({})],
      ["/me", ok(buildMe())],
    ]);
    renderSettings();
    await screen.findByText("Управляйте аккаунтом и приватностью");

    fireEvent.click(screen.getByRole("button", { name: "Выйти из аккаунта" }));

    expect(await screen.findByText("Экран входа")).toBeInTheDocument();
    expect(callsTo(fetchMock, "/auth/logout")).toBe(1);
  });

  it("navigates to /login even when logout request fails", async () => {
    stubFetch([
      ["/auth/logout", () => Promise.reject(new Error("offline"))],
      ["/me", ok(buildMe())],
    ]);
    renderSettings();
    await screen.findByText("Управляйте аккаунтом и приватностью");

    fireEvent.click(screen.getByRole("button", { name: "Выйти из аккаунта" }));

    expect(await screen.findByText("Экран входа")).toBeInTheDocument();
  });

  it("clears the status when a toggle changes after a failed load", async () => {
    stubFetch([["/me", fail(500, "INTERNAL", "Ошибка загрузки")]]);
    renderSettings();
    expect(await screen.findByText("Ошибка загрузки")).toBeInTheDocument();

    const cupidSwitch = screen.getAllByRole("switch")[3];
    fireEvent.click(cupidSwitch);
    expect(cupidSwitch).not.toBeChecked();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
