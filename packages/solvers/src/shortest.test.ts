import fc from "fast-check";
import {
  applyMoves,
  asSeen,
  isIdentity,
  normalizeOrientation,
  ORIENTATIONS,
  solvedState,
  statesEqual,
} from "@solvepath/cube-core";
import { anyMoves, faceMoves } from "../../cube-core/src/test/arbitraries";
import { describe, expect, it } from "vitest";
import { setupFor, shortestTo } from "./goals";
import { now } from "./clock";
import { initShortest, shortestSolution } from "./shortest";

describe("shortest", () => {
  it("builds its tables quickly", () => {
    const start = now();
    initShortest();
    expect(now() - start).toBeLessThan(2000);
  });

  it("solves 1,000 random cubes in at most 21 moves", () => {
    fc.assert(
      fc.property(faceMoves(60), (scramble) => {
        const state = applyMoves(solvedState(), scramble);
        const moves = shortestSolution(state, { timeMs: 0 });
        expect(moves.length).toBeLessThanOrEqual(21);
        expect(isIdentity(applyMoves(state, moves))).toBe(true);
      }),
      { numRuns: 1000, seed: 3 },
    );
  });

  it("finds shorter answers with more time, and stops on time", () => {
    const state = applyMoves(solvedState(), faceMovesFixed());
    const quick = shortestSolution(state, { timeMs: 0 });
    const start = now();
    const longer = shortestSolution(state, { timeMs: 300 });
    expect(now() - start).toBeLessThan(600);
    expect(longer.length).toBeLessThanOrEqual(quick.length);
    expect(isIdentity(applyMoves(state, longer))).toBe(true);
  });

  it("solves a cube held any way, as seen, with moves for that hold", () => {
    fc.assert(
      fc.property(anyMoves(40), (scramble) => {
        const state = applyMoves(solvedState(), scramble);
        const moves = shortestSolution(asSeen(state), { timeMs: 0 });
        // The real cube ends up solved in the hold it was in.
        expect(isIdentity(asSeen(applyMoves(state, moves)))).toBe(true);
      }),
      { numRuns: 200, seed: 4 },
    );
  });

  it("refuses a state with centers away from home", () => {
    const turned = applyMoves(solvedState(), [{ family: "x", amount: 1 }]);
    expect(() => shortestSolution(turned, { timeMs: 0 })).toThrow(/asSeen/);
  });

  it("reaches any target from any state (S then the moves is exactly T)", () => {
    fc.assert(
      fc.property(faceMoves(40), faceMoves(40), (a, b) => {
        const from = applyMoves(solvedState(), a);
        const to = applyMoves(solvedState(), b);
        const moves = shortestTo(from, to, { timeMs: 0 });
        expect(statesEqual(applyMoves(from, moves), to)).toBe(true);
      }),
      { numRuns: 300, seed: 5 },
    );
  });
});

function faceMovesFixed() {
  return fc.sample(faceMoves(60), { seed: 9, numRuns: 1 })[0]!;
}

describe("setupFor", () => {
  it("makes the real cube, turned to the usual hold, with its real colors, from any hold", () => {
    fc.assert(
      fc.property(anyMoves(40), (moves) => {
        const real = applyMoves(solvedState(), moves);
        const made = applyMoves(solvedState(), setupFor(real, { timeMs: 0 }));
        // The same cube: some whole-cube turn of the real one gives exactly what was made.
        expect(ORIENTATIONS.some((o) => statesEqual(applyMoves(real, o.rotation), made))).toBe(
          true,
        );
        expect(statesEqual(made, normalizeOrientation(real).state)).toBe(true);
      }),
      { numRuns: 200, seed: 21 },
    );
  });
});
