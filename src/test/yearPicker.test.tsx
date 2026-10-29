import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { YearPicker } from "../components/YearPicker";

function Picker() {
  const [year, setYear] = useState("2024");
  return <YearPicker value={year} onChange={setYear} min={1990} max={2026} />;
}

describe("Year-only calendar", () => {
  it("changes decades and returns just the selected year", () => {
    const { container } = render(<Picker />);
    fireEvent.click(screen.getByRole("button", { name: "Material year" }));
    expect(screen.getByRole("button", { name: "2027" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next decade" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Previous decade" }));
    fireEvent.click(screen.getByRole("button", { name: "2015" }));
    expect(screen.getByRole("button", { name: "Material year" })).toHaveTextContent("2015");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(container.querySelector("input[type=date]")).toBeNull();
  });

  it("enforces the earliest year and returns focus on Escape", () => {
    render(<Picker />);
    const trigger = screen.getByRole("button", { name: "Material year" });
    fireEvent.click(trigger);
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole("button", { name: "Previous decade" }));
    expect(screen.getByRole("button", { name: "Previous decade" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "1989" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "1990" })).toBeEnabled();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
