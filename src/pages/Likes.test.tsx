import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Likes } from "./Likes";
import { people } from "../data";

const liked = people.filter((p) => p.liked);
const fresh = liked.filter((p) => p.isNew);

function renderLikes() {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Likes />
    </MemoryRouter>,
  );
}

describe("Likes", () => {
  it("renders the heading and the new-matches counter", () => {
    renderLikes();
    expect(screen.getByRole("heading", { level: 1, name: "Симпатии" })).toBeInTheDocument();
    expect(screen.getByText("Люди, которым вы тоже понравились")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Новые совпадения/ })).toHaveTextContent(
      String(fresh.length),
    );
  });

  it("lists fresh matches with the «Новое» badge linking to their chat", () => {
    renderLikes();
    expect(screen.getAllByText("Новое")).toHaveLength(fresh.length);
    for (const person of fresh) {
      const link = screen.getByRole("link", { name: new RegExp(person.name) });
      expect(link).toHaveAttribute("href", `/app/messages?with=${person.id}`);
    }
  });

  it("renders every liked person as a tile with a write button", () => {
    renderLikes();
    for (const person of liked) {
      expect(
        screen.getByRole("heading", { name: `${person.name}, ${person.age}` }),
      ).toBeInTheDocument();
      const writeLinks = screen.getAllByRole("link", { name: /Написать/ });
      expect(writeLinks.length).toBe(liked.length);
    }
    for (const link of screen.getAllByRole("link", { name: /Написать/ })) {
      expect(link).toHaveAttribute("href", expect.stringMatching(/^\/app\/messages\?with=\d+$/));
    }
  });

  it("uses the mutual-sympathy caption for new matches and the plain one for the rest", () => {
    renderLikes();
    expect(screen.getAllByText("У вас взаимная симпатия")).toHaveLength(fresh.length);
    expect(screen.getAllByText("Вы понравились друг другу")).toHaveLength(
      liked.length - fresh.length,
    );
  });

  it("does not list people who are not liked", () => {
    renderLikes();
    for (const person of people.filter((p) => !p.liked)) {
      expect(screen.queryByRole("heading", { name: new RegExp(person.name) })).toBeNull();
    }
  });
});
