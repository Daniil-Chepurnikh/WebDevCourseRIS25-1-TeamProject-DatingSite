import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Layout } from "./Layout";
import {
  buildMe,
  fail,
  installLocalStorageMock,
  ok,
  resetDocumentA11yAttributes,
  stubFetch,
} from "../test/helpers";

function renderLayout(path = "/app") {
  return render(
    <MemoryRouter
      initialEntries={[path]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/app" element={<Layout />}>
          <Route index element={<p>Достижения дня</p>} />
          <Route path="messages" element={<p>Экран сообщений</p>} />
        </Route>
        <Route path="/login" element={<p>Экран входа</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Layout", () => {
  it("shows the current user and profile completeness after /me loads", async () => {
    stubFetch([["/me", ok(buildMe())]]);
    renderLayout();

    expect(await screen.findByText("Екатерина")).toBeInTheDocument();
    // phone + city + about + interests + looking_for/goal fields are present in the fixture
    expect(screen.getByText(/Профиль заполнен на \d+%/)).toBeInTheDocument();
    expect(screen.getByText("Достижения дня")).toBeInTheDocument();
  });

  it("shows the loading placeholder before /me resolves", () => {
    stubFetch([["/me", new Promise(() => undefined)]]);
    renderLayout();

    expect(screen.getByText("Загрузка…")).toBeInTheDocument();
    expect(screen.getByText(/Профиль заполнен на 0%/)).toBeInTheDocument();
  });

  it("redirects to /login when the session cannot be loaded", async () => {
    stubFetch([["/me", fail(401, "UNAUTHORIZED", "no session")]]);
    renderLayout();

    expect(await screen.findByText("Экран входа")).toBeInTheDocument();
  });

  it("renders the sidebar navigation with all sections", async () => {
    stubFetch([["/me", ok(buildMe({ name: "Анна", photo_url: "/me.jpg" }))]]);
    const { container } = renderLayout();

    expect(await screen.findByText("Анна")).toBeInTheDocument();
    for (const label of [
      "Знакомства",
      "Симпатии",
      "У костра",
      "Сообщения",
      "Мой профиль",
      "Настройки",
    ]) {
      expect(screen.getByRole("link", { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "Знакомства" })).toHaveAttribute("href", "/app");
    expect(screen.getByRole("navigation", { name: "Основное меню" })).toBeInTheDocument();
    expect(container.querySelector("img.avatar")).toHaveAttribute("src", "/me.jpg");
  });

  it("flushes the content area on the messages route", async () => {
    stubFetch([["/me", ok(buildMe())]]);
    const { container } = renderLayout("/app/messages");

    expect(await screen.findByText("Экран сообщений")).toBeInTheDocument();
    expect(container.querySelector("main")).toHaveClass("flush");
  });

  it("does not flush the content area on other routes", async () => {
    stubFetch([["/me", ok(buildMe())]]);
    const { container } = renderLayout("/app");

    expect(await screen.findByText("Достижения дня")).toBeInTheDocument();
    expect(container.querySelector("main")).not.toHaveClass("flush");
  });

  it("caps profile completeness at 100% for a fully filled user", async () => {
    stubFetch([
      [
        "/me",
        ok(
          buildMe({
            phone: "+7",
            about: "О себе",
            photo_url: "/me.jpg",
            interests: [{ id: 1, name_ru: "Кино", name_en: "Cinema" }],
          }),
        ),
      ],
    ]);
    renderLayout();

    expect(await screen.findByText(/Профиль заполнен на 100%/)).toBeInTheDocument();
  });

  describe("accessibility toggles in the sidebar", () => {
    beforeEach(() => {
      installLocalStorageMock();
    });

    afterEach(() => {
      resetDocumentA11yAttributes();
    });

    it("shows contrast and theme toggles that apply immediately", async () => {
      stubFetch([["/me", ok(buildMe())]]);
      renderLayout();
      await screen.findByText("Екатерина");

      fireEvent.click(screen.getByRole("button", { name: "Включить высокий контраст" }));
      expect(document.documentElement.getAttribute("data-contrast")).toBe("high");
      expect(
        screen.getByRole("button", { name: "Выключить высокий контраст" }),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Включить тёмную тему" }));
      expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
      expect(screen.getByRole("button", { name: "Включить светлую тему" })).toBeInTheDocument();
    });
  });
});
