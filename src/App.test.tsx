import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "./App";
import { buildMe, ok, stubFetch } from "./test/helpers";

function renderAppAt(path: string) {
  return render(
    <MemoryRouter
      initialEntries={[path]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <App />
    </MemoryRouter>,
  );
}

describe("App routes", () => {
  it("renders the landing page and its registration link", () => {
    render(
      <MemoryRouter
        initialEntries={["/"]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { level: 1, name: /Люди, с которыми/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Создать профиль" })).toHaveAttribute(
      "href",
      "/register",
    );
  });

  it("renders the login page at /login", () => {
    renderAppAt("/login");
    expect(screen.getByRole("heading", { name: "С возвращением" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Войти" })).toBeInTheDocument();
  });

  it("renders the registration page at /register", async () => {
    stubFetch([["/reference", ok({ cities: [], interests: [] })]]);
    renderAppAt("/register");
    expect(await screen.findByRole("heading", { name: "Создайте профиль" })).toBeInTheDocument();
    expect(screen.getByLabelText("Имя")).toBeInTheDocument();
  });

  it("redirects unknown paths to the landing page", async () => {
    renderAppAt("/no-such-page");
    expect(
      await screen.findByRole("heading", { level: 1, name: /Люди, с которыми/ }),
    ).toBeInTheDocument();
  });

  it("renders nested /app routes inside the layout sidebar", async () => {
    stubFetch([["/me", ok(buildMe())]]);
    renderAppAt("/app/likes");

    expect(await screen.findByRole("heading", { level: 1, name: "Симпатии" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Знакомства" })).toHaveAttribute("href", "/app");
    expect(await screen.findByText("Екатерина")).toBeInTheDocument();
  });
});
