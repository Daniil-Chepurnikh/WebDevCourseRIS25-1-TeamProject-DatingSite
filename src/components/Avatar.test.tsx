import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Avatar } from "./Avatar";

describe("Avatar", () => {
  it("renders the first letter as an aria-hidden placeholder without a photo", () => {
    const { container } = render(<Avatar person={{ name: "Анна", color: "#f2c9d2" }} />);
    const placeholder = container.querySelector(".avatar");
    expect(placeholder).not.toBeNull();
    expect(placeholder?.tagName).toBe("SPAN");
    expect(placeholder).toHaveAttribute("aria-hidden", "true");
    expect(placeholder).toHaveTextContent("А");
    expect(placeholder).toHaveStyle({ background: "#f2c9d2", width: "40px", height: "40px" });
  });

  it("renders an empty placeholder for an empty name", () => {
    const { container } = render(<Avatar person={{ name: "", color: "#000000" }} />);
    expect(container.querySelector(".avatar")).toHaveTextContent("");
  });

  it("renders a photo without alt text when a photo is provided", () => {
    const { container } = render(
      <Avatar person={{ name: "Анна", color: "#f2c9d2", photo: "/photos/anna.jpg" }} />,
    );
    const img = container.querySelector("img.avatar");
    expect(img).not.toBeNull();
    expect(img).toHaveAttribute("src", "/photos/anna.jpg");
    expect(img).toHaveAttribute("alt", "");
    expect(container.querySelector("span.avatar")).toBeNull();
  });

  it("scales size and font when a custom size is given", () => {
    const { container } = render(<Avatar person={{ name: "Борис", color: "#cfe3dc" }} size={64} />);
    const placeholder = container.querySelector(".avatar");
    expect(placeholder).toHaveStyle({ width: "64px", height: "64px", fontSize: "25.6px" });
    expect(placeholder).toHaveTextContent("Б");
  });
});
