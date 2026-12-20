import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";

const allNames: IconName[] = [
  "compass",
  "heart",
  "chat",
  "user",
  "gear",
  "fire",
  "close",
  "star",
  "filter",
  "send",
  "shield",
  "back",
  "edit",
  "sun",
  "moon",
];

describe("Icon", () => {
  it.each(allNames)("renders a decorative svg for %s", (name) => {
    const { container } = render(<Icon name={name} />);
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
    expect(svg?.firstChild).not.toBeNull();
  });

  it("uses size 20 by default and honours a custom size", () => {
    const { container, rerender } = render(<Icon name="heart" />);
    expect(container.querySelector("svg")).toHaveAttribute("width", "20");
    expect(container.querySelector("svg")).toHaveAttribute("height", "20");

    rerender(<Icon name="heart" size={32} />);
    expect(container.querySelector("svg")).toHaveAttribute("width", "32");
    expect(container.querySelector("svg")).toHaveAttribute("height", "32");
  });
});
