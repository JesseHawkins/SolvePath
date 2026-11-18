import { applyMoves, parseAlg, solvedState, statesEqual } from "@solvepath/cube-core";
import { solve } from "@solvepath/solvers";
import { describe, expect, it } from "vitest";
import { stageAt, stageStarts, stateAfter, stepsOf } from "./follow";

describe("following a plan", () => {
  const start = applyMoves(solvedState(), parseAlg("R U F' L2 D B' R2 U' F2 L D' B2 x"));
  const plan = solve(start, { method: "cfop" });

  it("lays every stage's moves out in order and ends solved", () => {
    const steps = stepsOf(plan);
    expect(steps).toHaveLength(plan.stages.reduce((n, s) => n + s.moves.length, 0));
    const end = stateAfter(start, plan, steps.length);
    expect(statesEqual(stateAfter(start, plan, 0), start)).toBe(true);
    // Solved, though maybe held a different way.
    expect(end.every((v, i) => Math.floor(v / 9) === Math.floor(end[i - (i % 9) + 4]! / 9))).toBe(
      true,
    );
  });

  it("knows which stage each step is in", () => {
    const starts = stageStarts(plan);
    plan.stages.forEach((s, i) => {
      if (s.moves.length > 0) expect(stageAt(plan, starts[i]!)).toBe(i);
    });
    expect(stageAt(plan, stepsOf(plan).length)).toBe(plan.stages.length - 1);
  });
});
