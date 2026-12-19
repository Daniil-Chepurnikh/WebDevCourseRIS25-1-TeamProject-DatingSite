import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Auth } from "./Auth";

describe("Auth login", () => {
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

    fireEvent.change(screen.getByLabelText("Электронная почта"), {
      target: { value: "person@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Пароль"), {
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

    fireEvent.change(screen.getByLabelText("Электронная почта"), {
      target: { value: "person@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Пароль"), {
      target: { value: "short" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Пароль должен быть не короче 8 символов",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
