import { describe, expect, it } from "vitest";
import {
  cities,
  firstChats,
  genders,
  goals,
  interestOptions,
  is_possible,
  me,
  people,
} from "./data";
import type { Filters, Person } from "./data";

const baseFilters: Filters = {
  min: 18,
  max: 100,
  gender: "Все",
  city: "Любой",
  interest: "Любые",
  goal: "Любая",
};

const alisa = people[0];

function filters(overrides: Partial<Filters> = {}): Filters {
  return { ...baseFilters, ...overrides };
}

describe("is_possible", () => {
  it("accepts a person when every filter is neutral", () => {
    expect(is_possible(alisa, baseFilters)).toBe(true);
  });

  it("includes age boundaries and rejects ages outside the range", () => {
    expect(is_possible(alisa, filters({ min: alisa.age, max: alisa.age }))).toBe(true);
    expect(is_possible(alisa, filters({ min: alisa.age + 1 }))).toBe(false);
    expect(is_possible(alisa, filters({ max: alisa.age - 1 }))).toBe(false);
  });

  it.each([
    ["gender", filters({ gender: "Мужчины" })],
    ["city", filters({ city: "Казань" })],
    ["interest", filters({ interest: "Книги" })],
    ["goal", filters({ goal: "Дружба" })],
  ])("rejects when the %s filter does not match", (_name, f) => {
    expect(is_possible(alisa, f)).toBe(false);
  });

  it("matches each concrete filter value", () => {
    expect(is_possible(alisa, filters({ gender: alisa.gender }))).toBe(true);
    expect(is_possible(alisa, filters({ city: alisa.city }))).toBe(true);
    expect(is_possible(alisa, filters({ interest: alisa.interests[0] }))).toBe(true);
    expect(is_possible(alisa, filters({ goal: alisa.goal }))).toBe(true);
  });
});

describe("demo data", () => {
  it("exports a consistent current user with a computed zodiac sign", () => {
    expect(me.name).toBeTruthy();
    expect(me.zodiac).toBeTruthy();
    expect(me.birthDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(me.interests.length).toBeGreaterThan(0);
  });

  it("gives every person an id, a zodiac sign and a colour placeholder", () => {
    const ids = people.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const person of people) {
      expect(person.name).toBeTruthy();
      expect(person.zodiac).toBeTruthy();
      expect(person.color).toMatch(/^#/);
      expect(person.age).toBeGreaterThanOrEqual(18);
    }
  });

  it("derives filter dictionaries from the people list without duplicates", () => {
    expect(cities).toContain("Любой");
    expect(cities).toContain(alisa.city);
    expect(new Set(cities).size).toBe(cities.length);

    expect(interestOptions).toContain("Любые");
    expect(interestOptions).toContain(alisa.interests[0]);
    expect(new Set(interestOptions).size).toBe(interestOptions.length);

    expect(goals).toEqual(["Любая", "Серьёзные отношения", "Общение", "Дружба"]);
    expect(genders).toEqual(["Все", "Женщины", "Мужчины"]);
  });

  it("links every first chat to an existing person and keeps senders valid", () => {
    const personIds = new Set(people.map((p) => p.id));
    for (const chat of firstChats) {
      expect(personIds.has(chat.id)).toBe(true);
      for (const message of chat.messages) {
        expect(["me", "them"]).toContain(message.from);
        expect(message.text).toBeTruthy();
      }
    }
  });

  it("keeps at least one person for every concrete gender filter", () => {
    for (const gender of ["Женщины", "Мужчины"] as const) {
      const person: Person | undefined = people.find((p) => p.gender === gender);
      expect(person).toBeDefined();
      expect(is_possible(person as Person, filters({ gender }))).toBe(true);
    }
  });
});
