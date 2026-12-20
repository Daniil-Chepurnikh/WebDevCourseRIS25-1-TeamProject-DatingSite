import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Landing } from "./Landing";
import { people } from "../data";
import { installLocalStorageMock, resetDocumentA11yAttributes } from "../test/helpers";

beforeEach(() => {
  installLocalStorageMock();
});

afterEach(() => {
  resetDocumentA11yAttributes();
});

function renderLanding() {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Landing />
    </MemoryRouter>,
  );
}

describe("Landing", () => {
  it("renders hero, login and registration links", () => {
    renderLanding();

    expect(screen.getByRole("heading", { level: 1, name: /Люди, с которыми/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Войти" })).toHaveAttribute("href", "/login");
    expect(screen.getAllByRole("link", { name: "Создать профиль" })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Создать профиль" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(screen.getByRole("link", { name: "Начать знакомиться" })).toHaveAttribute(
      "href",
      "/register",
    );
  });

  it("offers text-size, contrast and theme controls on the main screen", () => {
    renderLanding();

    const size = screen.getByRole("button", { name: /Размер текста 100%/ });
    expect(size).toBeInTheDocument();

    fireEvent.click(size);
    expect(document.documentElement.style.getPropertyValue("--font-scale")).toBe("1.15");
    expect(screen.getByRole("button", { name: /Размер текста 115%/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Включить высокий контраст" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Включить тёмную тему" })).toBeInTheDocument();
  });

  it("shows the trust badges", () => {
    renderLanding();
    expect(screen.getByText("Бережное пространство для знакомств")).toBeInTheDocument();
    expect(screen.getByText(/Забота о безопасности/)).toBeInTheDocument();
    expect(screen.getByText(/Защищённый диалог/)).toBeInTheDocument();
  });

  it("renders the three steps in order", () => {
    renderLanding();
    const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(["Расскажите о себе", "Находите своих", "Начните разговор"]);
    expect(screen.getByText("Три шага навстречу")).toBeInTheDocument();
    for (const num of ["01", "02", "03"]) {
      expect(screen.getByText(num)).toBeInTheDocument();
    }
  });

  it("previews demo profiles in the decorative stack", () => {
    const { container } = renderLanding();
    const stack = container.querySelector(".stack");
    expect(stack).toHaveAttribute("aria-hidden", "true");
    expect(stack).toHaveTextContent(`${people[0].name}, ${people[0].age}`);
    expect(stack).toHaveTextContent(`${people[0].city} · ${people[0].distance} км`);
    expect(stack).toHaveTextContent(`3 общих интереса: ${people[0].interests.join(" · ")}`);
    expect(stack).toHaveTextContent("Взаимная симпатия");
  });
});
