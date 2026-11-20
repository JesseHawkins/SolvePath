import { describe, expect, it } from "vitest";
import { formatAverage, formatSolve, formatTime } from "./format";
import { DNF } from "./stats";

describe("formatting times", () => {
  it("cuts singles to hundredths", () => {
    expect(formatTime(12_349)).toBe("12.34");
    expect(formatTime(0)).toBe("0.00");
    expect(formatTime(62_340)).toBe("1:02.34");
    expect(formatTime(3_723_450)).toBe("1:02:03.45");
    expect(formatTime(DNF)).toBe("DNF");
  });

  it("rounds averages to hundredths", () => {
    expect(formatAverage(12_345)).toBe("12.35");
    expect(formatAverage(12_344)).toBe("12.34");
    expect(formatAverage(null)).toBe("-");
    expect(formatAverage(DNF)).toBe("DNF");
  });

  it("shows penalties", () => {
    expect(formatSolve(12_340, "ok")).toBe("12.34");
    expect(formatSolve(12_340, "plus2")).toBe("14.34+");
    expect(formatSolve(12_340, "dnf")).toBe("DNF(12.34)");
    expect(formatSolve(0, "dnf")).toBe("DNF");
  });
});
