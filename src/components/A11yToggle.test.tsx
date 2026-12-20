import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { A11yToggle } from "./A11yToggle";
import { setA11ySettings } from "../lib/a11y";
import { installLocalStorageMock, resetDocumentA11yAttributes } from "../test/helpers";

describe("A11yToggle", () => {
  beforeEach(() => {
    installLocalStorageMock();
  });

  afterEach(() => {
    resetDocumentA11yAttributes();
  });

  it("starts unpressed with defaults", () => {
    render(<A11yToggle />);
    const button = screen.getByRole("button", { name: "Включить высокий контраст" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).toHaveTextContent("Контраст: выкл");
  });

  it("toggles high contrast on and off, persisting and applying it", () => {
    render(<A11yToggle />);

    fireEvent.click(screen.getByRole("button", { name: "Включить высокий контраст" }));
    expect(screen.getByRole("button", { name: "Выключить высокий контраст" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Выключить высокий контраст" })).toHaveTextContent(
      "Контраст: вкл",
    );
    expect(document.documentElement.getAttribute("data-contrast")).toBe("high");
    expect(window.localStorage.getItem("blizko.a11y")).toContain('"highContrast":true');

    fireEvent.click(screen.getByRole("button", { name: "Выключить высокий контраст" }));
    expect(screen.getByRole("button", { name: "Включить высокий контраст" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(document.documentElement.getAttribute("data-contrast")).toBeNull();
    expect(window.localStorage.getItem("blizko.a11y")).toContain('"highContrast":false');
  });

  it("initialises from stored settings", () => {
    window.localStorage.setItem(
      "blizko.a11y",
      JSON.stringify({ highContrast: true, textScale: 115, theme: "dark" }),
    );
    render(<A11yToggle />);
    expect(screen.getByRole("button", { name: "Выключить высокий контраст" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("syncs when another control changes settings via a11y:change", () => {
    render(<A11yToggle />);
    expect(screen.getByRole("button", { name: "Включить высокий контраст" })).toBeInTheDocument();

    act(() => {
      setA11ySettings({ highContrast: true, textScale: 100, theme: "system" });
    });

    expect(screen.getByRole("button", { name: "Выключить высокий контраст" })).toBeInTheDocument();
  });
});
