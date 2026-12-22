import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { CupidArrows } from "./CupidArrows";

it("показывает активными только оставшиеся стрелы и сообщает остаток", () => {
  const { container, rerender } = render(<CupidArrows remaining={2} />);

  const widget = screen.getByRole("img", { name: "Стрелы купидона: 2 из 3" });
  expect(widget).toHaveAttribute("title", "Стрелы купидона: 2 из 3");
  expect(container.querySelectorAll(".cupid-arrow")).toHaveLength(3);
  expect(container.querySelectorAll(".cupid-arrow.is-active")).toHaveLength(2);

  rerender(<CupidArrows remaining={0} />);
  expect(screen.getByRole("img", { name: "Стрелы купидона: 0 из 3" })).toBeInTheDocument();
  expect(container.querySelectorAll(".cupid-arrow.is-active")).toHaveLength(0);
});
