import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Logo } from "./Logo";

describe("Logo", () => {
  it("links to the home page and spells «близко» with a highlighted initial", () => {
    render(
      <MemoryRouter>
        <Logo />
      </MemoryRouter>,
    );

    const link = screen.getByRole("link");
    expect(link.textContent?.replace(/\s+/g, "")).toMatch(/близко/i);
    expect(link).toHaveAttribute("href", "/");
    expect(link).toHaveClass("logo");
    expect(screen.getByText("Б")).toBeInTheDocument();
    expect(screen.getByText("лизко")).toBeInTheDocument();
  });

  it("marks the decorative mark as aria-hidden", () => {
    const { container } = render(
      <MemoryRouter>
        <Logo />
      </MemoryRouter>,
    );
    expect(container.querySelector(".logo-mark")).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector("svg.logo-svg")).not.toBeNull();
  });
});
