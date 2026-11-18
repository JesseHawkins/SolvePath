import fc from "fast-check";
import { applyMoves, parseAlg, solvedState, statesEqual, formatAlg } from "@solvepath/cube-core";
import { anyMoves } from "../../cube-core/src/test/arbitraries";
import { describe, expect, it } from "vitest";
import { mergeTurns } from "./tracker";

describe("mergeTurns", () => {
  it("joins neighbors and cancels", () => {
    expect(formatAlg(mergeTurns(parseAlg("U U' R U U R2 R2 y y")))).toBe("R U2 y2");
    expect(formatAlg(mergeTurns(parseAlg("U U2 U")))).toBe("");
  });
  it("never changes what the moves do", () => {
    fc.assert(
      fc.property(anyMoves(30), (moves) => {
        const a = applyMoves(solvedState(), moves);
        const b = applyMoves(solvedState(), mergeTurns(moves));
        expect(statesEqual(a, b)).toBe(true);
      }),
    );
  });
});
