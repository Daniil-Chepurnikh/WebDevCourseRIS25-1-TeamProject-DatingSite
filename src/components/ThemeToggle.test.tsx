import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ThemeToggle } from "./ThemeToggle";
import { setA11ySettings } from "../lib/a11y";
import { installLocalStorageMock, resetDocumentA11yAttributes } from "../test/helpers";

describe("ThemeToggle", () => {
  beforeEach(() => {
    installLocalStorageMock();
  });

  afterEach(() => {
    resetDocumentA11yAttributes();
  });

  it("offers the dark theme by default", () => {
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: "Включить тёмную тему" });
    expect(button).toHaveTextContent("Тёмная");
    expect(button).toHaveAttribute("title", "Включить тёмную тему");
  });

  it("cycles light -> dark -> light, persisting and applying the theme", () => {
    render(<ThemeToggle />);

    fireEvent.click(screen.getByRole("button", { name: "Включить тёмную тему" }));
    expect(screen.getByRole("button", { name: "Включить светлую тему" })).toHaveTextContent(
      "Светлая",
    );
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(window.localStorage.getItem("blizko.a11y")).toContain('"theme":"dark"');

    fireEvent.click(screen.getByRole("button", { name: "Включить светлую тему" }));
    expect(screen.getByRole("button", { name: "Включить тёмную тему" })).toBeInTheDocument();
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(window.localStorage.getItem("blizko.a11y")).toContain('"theme":"light"');
  });

  it("initialises from a stored dark theme", () => {
    window.localStorage.setItem(
      "blizko.a11y",
      JSON.stringify({ highContrast: false, textScale: 100, theme: "dark" }),
    );
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Включить светлую тему" })).toBeInTheDocument();
  });

  it("syncs when another control changes settings via a11y:change", () => {
    render(<ThemeToggle />);

    act(() => {
      setA11ySettings({ highContrast: false, textScale: 100, theme: "dark" });
    });

    expect(screen.getByRole("button", { name: "Включить светлую тему" })).toBeInTheDocument();
  });
});
