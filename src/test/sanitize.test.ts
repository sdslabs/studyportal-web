import { describe, it, expect } from "vitest";
import { sanitizeInput } from "../utils/sanitize";

describe("sanitizeInput", () => {
  it("strips HTML tags completely", () => {
    expect(sanitizeInput("<script>alert('xss')</script>Hello")).toBe("alert('xss')Hello");
    expect(sanitizeInput("<b>Important</b> <i>Project</i>")).toBe("Important Project");
    expect(sanitizeInput("<img src=x onerror=alert(1)>Test")).toBe("Test");
  });

  it("strips non-printable control characters and null bytes", () => {
    expect(sanitizeInput("Mid\x00Term\x07Prep")).toBe("MidTermPrep");
    expect(sanitizeInput("Hello\x1B[31mColor")).toBe("Hello[31mColor");
  });

  it("trims and collapses whitespace in single-line mode", () => {
    expect(sanitizeInput("   Multiple    Spaces   ")).toBe("Multiple Spaces");
    expect(sanitizeInput("Line 1\nLine 2")).toBe("Line 1 Line 2");
  });

  it("preserves newlines in multiLine mode but strips HTML and control chars", () => {
    const multi = "<p>Line 1\x00</p>\nLine 2\n\n<script>bad()</script>Line 3";
    const cleaned = sanitizeInput(multi, true);
    expect(cleaned).toContain("Line 1\nLine 2\n\nbad()Line 3");
    expect(cleaned).not.toContain("<p>");
    expect(cleaned).not.toContain("\x00");
  });

  it("returns empty string for falsy/empty values", () => {
    expect(sanitizeInput("")).toBe("");
    expect(sanitizeInput("    ")).toBe("");
    expect(sanitizeInput("<script></script>")).toBe("");
  });
});
