import { describe, expect, it } from "vitest";
import { MOSAICS, PATTERNS } from "@solvepath/algs";
import { en } from "./en";

describe("words", () => {
  it("every pattern has a name", () => {
    const names = en.patterns.names as Record<string, string>;
    for (const p of PATTERNS) expect(names[p.id.slice("pattern.".length)], p.id).toBeTruthy();
    expect(Object.keys(names)).toHaveLength(PATTERNS.length);
  });

  it("every picture made of several cubes has a name", () => {
    const names = en.patterns.mosaics.names as Record<string, string>;
    for (const m of MOSAICS) expect(names[m.id.slice("mosaic.".length)], m.id).toBeTruthy();
    expect(Object.keys(names)).toHaveLength(MOSAICS.length);
  });

  it("never uses an em dash", () => {
    expect(JSON.stringify(en)).not.toContain(String.fromCharCode(0x2014));
  });
});
