import { describe, expect, it } from "vitest";
import { allF2lKeys, allOllKeys, allPllKeys, SOLVED_F2L, SOLVED_OLL, SOLVED_PLL } from "./cases";

describe("counting every case (no algorithms involved)", () => {
  it("finds 57 OLL cases, 21 PLL cases, and 41 F2L cases", () => {
    const count = (keys: Set<string>, solved: string) => {
      expect(keys.has(solved)).toBe(true);
      return keys.size - 1;
    };
    expect(count(allOllKeys(), SOLVED_OLL)).toBe(57);
    expect(count(allPllKeys(), SOLVED_PLL)).toBe(21);
    expect(count(allF2lKeys(), SOLVED_F2L)).toBe(41);
  });
});
