import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Campfire } from "./Campfire";
import { people } from "../data";

const matched = people.filter((p) => p.liked);

function renderCampfire() {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Campfire />
    </MemoryRouter>,
  );
}

function seatButton(name: string): HTMLElement {
  const button = screen
    .getAllByRole("button")
    .find((b) => b.classList.contains("campfire-seat-select") && b.textContent?.includes(name));
  if (!button) throw new Error(`seat button for ${name} not found`);
  return button;
}

describe("Campfire", () => {
  it("renders the heading, the animated fire and every matched person around it", () => {
    renderCampfire();

    expect(screen.getByRole("heading", { level: 1, name: "У костра" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Анимированный костёр" })).toBeInTheDocument();
    expect(screen.getByText("Посиделки у костра")).toBeInTheDocument();
    expect(screen.getByText("Выберите до 3 человек для сравнения")).toBeInTheDocument();

    for (const person of matched) {
      expect(seatButton(person.name)).toBeInTheDocument();
      expect(screen.getAllByText(new RegExp(person.name)).length).toBeGreaterThan(0);
    }
    // only mutual sympathies sit at the fire
    for (const person of people.filter((p) => !p.liked)) {
      expect(screen.queryByText(new RegExp(person.name))).toBeNull();
    }
  });

  it("links every seat to a chat with that person", () => {
    renderCampfire();
    const chatLinks = screen.getAllByRole("link", { name: /Чат/ });
    expect(chatLinks).toHaveLength(matched.length);
    const hrefs = chatLinks.map((l) => l.getAttribute("href"));
    for (const person of matched) {
      expect(hrefs).toContain(`/app/messages?with=${person.id}`);
    }
  });

  it("shows the comparison panel for a selected person", () => {
    const { container } = renderCampfire();
    const person = matched[0];

    fireEvent.click(seatButton(person.name));

    expect(seatButton(person.name)).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Сравнение выбранных (1/3)")).toBeInTheDocument();
    expect(container.textContent).toContain(`Цель: ${person.goal}`);
    expect(container.textContent).toContain(`Профессия: ${person.job}`);
    expect(screen.getByRole("link", { name: "Написать" })).toHaveAttribute(
      "href",
      `/app/messages?with=${person.id}`,
    );
  });

  it("deselects a person when their seat is clicked again", () => {
    renderCampfire();
    const person = matched[1];

    fireEvent.click(seatButton(person.name));
    expect(screen.getByText("Сравнение выбранных (1/3)")).toBeInTheDocument();

    fireEvent.click(seatButton(person.name));
    expect(seatButton(person.name)).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText(/Сравнение выбранных/)).toBeNull();
  });

  it("keeps at most 3 selected, dropping the oldest when a fourth is picked", () => {
    const { container } = renderCampfire();
    const [first, second, third, fourth] = matched;

    fireEvent.click(seatButton(first.name));
    fireEvent.click(seatButton(second.name));
    fireEvent.click(seatButton(third.name));
    expect(screen.getByText("Сравнение выбранных (3/3)")).toBeInTheDocument();

    fireEvent.click(seatButton(fourth.name));
    expect(screen.getByText("Сравнение выбранных (3/3)")).toBeInTheDocument();
    expect(seatButton(first.name)).toHaveAttribute("aria-pressed", "false");
    expect(seatButton(fourth.name)).toHaveAttribute("aria-pressed", "true");
    // the dropped person's comparison card («Профессия: ...») is gone
    expect(container.textContent).not.toContain(`Профессия: ${first.job}`);
    expect(container.textContent).toContain(`Профессия: ${fourth.job}`);
  });

  it("resets the whole selection with the reset button", () => {
    renderCampfire();
    fireEvent.click(seatButton(matched[0].name));
    fireEvent.click(seatButton(matched[1].name));
    expect(screen.getByText("Сравнение выбранных (2/3)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Сбросить выбор" }));
    expect(screen.queryByText(/Сравнение выбранных/)).toBeNull();
    expect(seatButton(matched[0].name)).toHaveAttribute("aria-pressed", "false");
    expect(seatButton(matched[1].name)).toHaveAttribute("aria-pressed", "false");
  });
});
