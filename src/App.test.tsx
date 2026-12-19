import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "./App";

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
});
