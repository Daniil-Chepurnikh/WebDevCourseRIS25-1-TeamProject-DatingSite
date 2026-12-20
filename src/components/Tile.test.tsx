import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Tile } from "./Tile";
import type { Person } from "../data";

const person: Person = {
  id: 9,
  name: "Ольга",
  age: 33,
  city: "Казань",
  job: "Дизайнер",
  zodiac: "Лев",
  quote: "Цитата",
  gender: "Женщины",
  goal: "Дружба",
  interests: ["Кино"],
  distance: 12,
  online: true,
  color: "#e3d3ee",
};

describe("Tile", () => {
  it("renders name, age, city and children with a colour placeholder", () => {
    const { container } = render(
      <Tile person={person}>
        <p>extra content</p>
      </Tile>,
    );

    expect(screen.getByRole("heading", { name: "Ольга, 33" })).toBeInTheDocument();
    expect(screen.getByText("Казань")).toBeInTheDocument();
    expect(screen.getByText("extra content")).toBeInTheDocument();

    const photoBox = container.querySelector(".tile-photo");
    expect(photoBox?.tagName).toBe("DIV");
    expect(photoBox).toHaveTextContent("О");
    expect(photoBox).toHaveStyle({ background: "#e3d3ee" });
  });

  it("renders a photo instead of the placeholder when one is set", () => {
    const { container } = render(<Tile person={{ ...person, photo: "/photos/olga.jpg" }} />);
    const img = container.querySelector("img.tile-photo");
    expect(img).toHaveAttribute("src", "/photos/olga.jpg");
    expect(img).toHaveAttribute("alt", "");
  });

  it("renders an empty placeholder for an empty name", () => {
    const { container } = render(<Tile person={{ ...person, name: "" }} />);
    expect(container.querySelector(".tile-photo")).toHaveTextContent("");
  });

  it("renders without children", () => {
    render(<Tile person={person} />);
    expect(screen.getByRole("heading", { name: "Ольга, 33" })).toBeInTheDocument();
  });
});
