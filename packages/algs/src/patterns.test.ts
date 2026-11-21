import {
  applyMoves,
  asSeen,
  cubieFromStickers,
  faceletString,
  ORIENTATIONS,
  parseAlg,
  solvedState,
  statesEqual,
  type CubeState,
} from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { PATTERNS } from "./data";

const make = (moves: string) => applyMoves(solvedState(), parseAlg(moves));
/** The same pattern however the whole cube is turned. */
const canonical = (s: CubeState) =>
  ORIENTATIONS.map((o) => faceletString(asSeen(applyMoves(s, o.rotation)))).sort()[0]!;

describe("patterns", () => {
  it("has 91 patterns, all different", () => {
    expect(PATTERNS).toHaveLength(91);
    expect(new Set(PATTERNS.map((p) => canonical(make(p.moves)))).size).toBe(91);
    expect(new Set(PATTERNS.map((p) => p.id)).size).toBe(91);
  });

  for (const p of PATTERNS) {
    it(`${p.id}: the moves make the source's picture`, () => {
      expect(p.source).toMatch(/^https:\/\//);
      expect(p.picture).toMatch(/^https:\/\//);
      const state = make(p.moves);
      expect(statesEqual(state, solvedState())).toBe(false);
      expect(faceletString(asSeen(state)).slice(0, 27)).toBe(p.pictureNet);
      if (p.alsoIn) expect(canonical(make(p.alsoIn.moves))).toBe(canonical(state));
    });
  }

  // What the pattern names promise, checked on the pieces.
  const byId = (id: string) =>
    cubieFromStickers(asSeen(make(PATTERNS.find((p) => p.id === id)!.moves)));

  it("superflip: every edge in its place and flipped, every corner solved", () => {
    const c = byId("pattern.superflip");
    expect(c.ep).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(c.eo).toEqual(Array(12).fill(1));
    expect(c.cp).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(c.co).toEqual(Array(8).fill(0));
  });

  it("checkerboard: every face alternates its own color and the opposite color", () => {
    const f = faceletString(
      asSeen(make(PATTERNS.find((p) => p.id === "pattern.checkerboard")!.moves)),
    );
    const opposite: Record<string, string> = { U: "D", D: "U", R: "L", L: "R", F: "B", B: "F" };
    for (let face = 0; face < 6; face++) {
      const s = f.slice(face * 9, face * 9 + 9);
      const own = s[4]!;
      expect(s).toBe(
        [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (i % 2 === 0 ? own : opposite[own])).join(""),
      );
    }
  });

  it("six spots: every face is one color except its center", () => {
    const f = faceletString(
      asSeen(make(PATTERNS.find((p) => p.id === "pattern.six-spots")!.moves)),
    );
    for (let face = 0; face < 6; face++) {
      const s = f.slice(face * 9, face * 9 + 9);
      const ring = s.slice(0, 4) + s.slice(5);
      expect(new Set(ring).size).toBe(1);
      expect(ring[0]).not.toBe(s[4]);
    }
  });
});
