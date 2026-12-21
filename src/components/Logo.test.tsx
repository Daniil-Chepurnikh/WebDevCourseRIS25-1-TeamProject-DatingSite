import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Logo } from "./Logo";

describe("Logo", () => {
  it("generates unique SVG IDs across multiple instances", () => {
    const { container } = render(
      <MemoryRouter>
        <Logo />
        <Logo />
      </MemoryRouter>,
    );

    const gradients = Array.from(container.querySelectorAll("linearGradient, radialGradient"));
    const clips = Array.from(container.querySelectorAll("clipPath"));
    const ids = [...gradients, ...clips].map((el) => el.getAttribute("id"));

    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);

    // Все url(#...) ссылки должны указывать на существующие ID
    const urlRefs = Array.from(
      container.querySelectorAll("[fill*='url(#'], [clip-path*='url(#']"),
    ).flatMap((el) => {
      const refs: string[] = [];
      const fill = el.getAttribute("fill") ?? "";
      const clipPath = el.getAttribute("clip-path") ?? "";
      for (const value of [fill, clipPath]) {
        const match = /url\(#([^)]+)\)/.exec(value);
        if (match) refs.push(match[1]);
      }
      return refs;
    });

    for (const ref of urlRefs) {
      expect(container.querySelector(`[id="${ref}"]`)).toBeInTheDocument();
    }
  });
});
