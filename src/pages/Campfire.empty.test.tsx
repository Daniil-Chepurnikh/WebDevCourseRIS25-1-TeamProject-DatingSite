import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Person } from "../data";

const state = vi.hoisted(() => ({ people: [] as unknown[] }));

vi.mock("../data", () => ({ people: state.people }));

import { Campfire } from "./Campfire";

function person(id: number, name: string, liked: boolean): Person {
  return {
    id,
    name,
    age: 30,
    city: "Москва",
    job: "Тестировщик",
    zodiac: "Лев",
    quote: "",
    gender: "Женщины",
    goal: "Дружба",
    interests: ["Кино"],
    distance: 1,
    online: false,
    color: "#f2c9d2",
    liked: liked || undefined,
  };
}

function setPeople(list: Person[]) {
  state.people.length = 0;
  state.people.push(...list);
}

function renderCampfire() {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Campfire />
    </MemoryRouter>,
  );
}

describe("Campfire with few matches", () => {
  beforeEach(() => {
    setPeople([]);
  });

  it("shows the empty state when there are no people at all", () => {
    renderCampfire();
    expect(screen.getByRole("heading", { name: "У костра пока тихо" })).toBeInTheDocument();
    expect(screen.getByText(/Здесь собираются только взаимные симпатии/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Перейти к знакомствам" })).toHaveAttribute(
      "href",
      "/app",
    );
  });

  it("shows the empty state with a single mutual sympathy", () => {
    setPeople([person(1, "Нина", true)]);
    renderCampfire();
    expect(screen.getByRole("heading", { name: "У костра пока тихо" })).toBeInTheDocument();
  });

  it("shows the empty state when nobody is liked", () => {
    setPeople([person(1, "Нина", false), person(2, "Ольга", false)]);
    renderCampfire();
    expect(screen.getByRole("heading", { name: "У костра пока тихо" })).toBeInTheDocument();
    expect(screen.queryByText("Нина, 30")).toBeNull();
  });

  it("seats more than six people around a taller fire", () => {
    setPeople(Array.from({ length: 7 }, (_, i) => person(i + 1, `Гость${i + 1}`, true)));
    renderCampfire();

    const seats = screen.getAllByRole("button").filter((b) => b.textContent?.includes(", 30"));
    expect(seats).toHaveLength(7);
  });

  it("seats exactly two people around the fire", () => {
    setPeople([person(1, "Нина", true), person(2, "Ольга", true)]);
    renderCampfire();

    expect(screen.queryByText("У костра пока тихо")).toBeNull();
    const seats = screen.getAllByRole("button").filter((b) => b.textContent?.includes(", 30"));
    expect(seats).toHaveLength(2);

    fireEvent.click(seats[0]);
    expect(screen.getByText("Сравнение выбранных (1/3)")).toBeInTheDocument();
  });
});
