/**
 * Every practice position is what it says (PLAN.md 7.4): a case's position has that
 * case's signature with everything else as the case expects, a scramble is exactly its
 * length with nothing that cancels, and a pattern is the pattern.
 */
import {
  applyMoves,
  cubieFromStickers,
  parseAlg,
  solvedState,
  statesEqual,
} from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import {
  caseOf,
  f2lKey,
  firstTwoLayersSolved,
  ollKey,
  othersSolved,
  pllKey,
  SOLVED_OLL,
  setupState,
} from "./cases";
import { caseById, defaultAlg, patternById } from "./data";
import { easyScramble, PRACTICE, practiceById, practiceSetup } from "./practice";

/** A repeatable stand-in for Math.random. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return s / 2 ** 31;
  };
}

const AXIS: Record<string, number> = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };

describe("practice positions", () => {
  it("have unique ids, and every id is found", () => {
    const ids = PRACTICE.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(practiceById(id)?.id).toBe(id);
  });

  for (const entry of PRACTICE) {
    if (entry.kind === "case") {
      it(`${entry.id} is the ${entry.case} case, with the rest as the case needs`, () => {
        const found = caseById(entry.case)!;
        expect(found).toBeDefined();
        const made = cubieFromStickers(setupState(practiceSetup(entry)));
        const want = cubieFromStickers(caseOf(defaultAlg(found)));
        if (found.set === "oll") {
          expect(ollKey(made)).toBe(ollKey(want));
          expect(firstTwoLayersSolved(made)).toBe(true);
        } else if (found.set === "pll") {
          expect(ollKey(made)).toBe(SOLVED_OLL);
          expect(pllKey(made)).toBe(pllKey(want));
          expect(firstTwoLayersSolved(made)).toBe(true);
        } else {
          expect(f2lKey(made)).toBe(f2lKey(want));
          expect(othersSolved(made)).toBe(true);
        }
      });
    }
    if (entry.kind === "pattern") {
      it(`${entry.id} makes the ${entry.pattern} pattern`, () => {
        const pattern = patternById(entry.pattern)!;
        const made = applyMoves(solvedState(), parseAlg(practiceSetup(entry)));
        expect(statesEqual(made, applyMoves(solvedState(), parseAlg(pattern.moves)))).toBe(true);
      });
    }
    if (entry.kind === "scramble") {
      it(`${entry.id}: exactly ${entry.length} turns, nothing cancels`, () => {
        for (let seed = 1; seed < 200; seed++) {
          const moves = parseAlg(practiceSetup(entry, seeded(seed)));
          expect(moves).toHaveLength(entry.length);
          moves.forEach((m, i) => {
            const last = moves[i - 1];
            const before = moves[i - 2];
            if (last) expect(m.family).not.toBe(last.family);
            if (last && before && AXIS[last.family] === AXIS[m.family]) {
              expect(AXIS[before.family]).not.toBe(AXIS[m.family]);
            }
          });
          // Never solved by accident.
          expect(statesEqual(applyMoves(solvedState(), moves), solvedState())).toBe(false);
        }
      });
    }
  }

  it("scrambles are face turns only", () => {
    const moves = easyScramble(30, seeded(9));
    for (const m of moves) expect("URFDLB").toContain(m.family);
  });
});
