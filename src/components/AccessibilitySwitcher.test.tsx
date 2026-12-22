import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { AccessibilityProvider } from "../a11y/AccessibilityProvider";
import { STORAGE_KEY } from "../a11y/preferences";
import { AccessibilitySwitcher } from "./AccessibilitySwitcher";

function renderSwitcher() {
  return render(
    <AccessibilityProvider>
      <AccessibilitySwitcher />
    </AccessibilityProvider>,
  );
}

function openPanel() {
  fireEvent.click(screen.getByRole("button", { name: "Режимы отображения и доступности" }));
}

function stored() {
  return JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, unknown>;
}

describe("AccessibilitySwitcher", () => {
  beforeEach(() => {
    window.localStorage.clear();
    const root = document.documentElement;
    root.removeAttribute("data-theme");
    root.removeAttribute("data-contrast");
    root.removeAttribute("data-colorblind");
    root.removeAttribute("data-low-vision");
    root.style.removeProperty("--text-scale");
  });

  it("opens a labelled dialog and exposes expanded state", () => {
    renderSwitcher();
    const trigger = screen.getByRole("button", {
      name: "Режимы отображения и доступности",
    });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    openPanel();
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("dialog", { name: "Режимы отображения" })).toBeInTheDocument();
  });

  it("toggles dark theme, high contrast and colorblind modes", () => {
    renderSwitcher();
    openPanel();

    fireEvent.click(screen.getByRole("switch", { name: /Тёмная тема/ }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(stored().theme).toBe("dark");

    fireEvent.click(screen.getByRole("switch", { name: /Высокий контраст/ }));
    expect(document.documentElement.dataset.contrast).toBe("high");
    expect(stored().contrast).toBe(true);

    fireEvent.click(screen.getByRole("switch", { name: /Режим для дальтоников/ }));
    expect(document.documentElement.dataset.colorblind).toBe("true");
    expect(stored().colorblind).toBe(true);
  });

  it("enables low vision mode, adjusts text size and resets modes without losing the theme", () => {
    renderSwitcher();
    openPanel();

    fireEvent.click(screen.getByRole("switch", { name: /Тёмная тема/ }));
    fireEvent.click(screen.getByRole("switch", { name: /Режим для слабовидящих/ }));
    expect(document.documentElement.dataset.lowVision).toBe("true");
    expect(document.documentElement.style.getPropertyValue("--text-scale")).toBe("1.3");
    expect(screen.getByText("130%")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Увеличить размер текста" }));
    expect(screen.getByText("150%")).toBeInTheDocument();
    expect(document.documentElement.style.getPropertyValue("--text-scale")).toBe("1.5");

    fireEvent.click(screen.getByRole("button", { name: "Уменьшить размер текста" }));
    expect(screen.getByText("130%")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Сбросить режимы" }));
    expect(document.documentElement.dataset.lowVision).toBe("false");
    expect(document.documentElement.style.getPropertyValue("--text-scale")).toBe("1");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("button", { name: "Сбросить режимы" })).toBeDisabled();
  });

  it("closes with Escape and returns focus to the trigger", () => {
    renderSwitcher();
    const trigger = screen.getByRole("button", {
      name: "Режимы отображения и доступности",
    });
    openPanel();
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("closes when clicking outside the panel", () => {
    renderSwitcher();
    openPanel();
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.mouseDown(document.body);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows active mode count in the summary", () => {
    renderSwitcher();
    const summary = screen.getByText(/Дополнительные режимы выключены|Активно режимов/);
    expect(summary).toBeInTheDocument();

    openPanel();
    fireEvent.click(screen.getByRole("switch", { name: /Высокий контраст/ }));
    fireEvent.click(screen.getByRole("switch", { name: /Режим для дальтоников/ }));

    expect(screen.getByText(/Активно режимов: 2/)).toBeInTheDocument();
  });

  it("does not show a numeric badge on the eye trigger when modes are active", () => {
    renderSwitcher();
    openPanel();
    fireEvent.click(screen.getByRole("switch", { name: /Высокий контраст/ }));

    const trigger = screen.getByRole("button", { name: "Режимы отображения и доступности" });
    expect(trigger.querySelector(".a11y-eye-count")).toBeNull();
    expect(trigger).not.toHaveTextContent(/\d/);
  });

  it("disables text scale buttons at boundaries", () => {
    renderSwitcher();
    openPanel();

    const decrease = screen.getByRole("button", {
      name: "Уменьшить размер текста",
    });
    const increase = screen.getByRole("button", {
      name: "Увеличить размер текста",
    });

    expect(decrease).toBeDisabled();
    expect(increase).not.toBeDisabled();

    // Увеличиваем до максимума
    for (let i = 0; i < 10; i++) {
      fireEvent.click(increase);
    }
    expect(screen.getByText("200%")).toBeInTheDocument();
    expect(increase).toBeDisabled();
  });
});
