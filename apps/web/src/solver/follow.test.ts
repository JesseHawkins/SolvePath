import { applyMoves, parseAlg, solvedState, statesEqual } from "@solvepath/cube-core";
import { solve } from "@solvepath/solvers";
import { describe, expect, it } from "vitest";
import { planFrom, stageAt, stageStarts, stateAfter, stepsOf } from "./follow";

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

describe("the rest of a plan, after a rescan", () => {
  const start = applyMoves(solvedState(), parseAlg("R U F' L2 D B' R2 U' F2 L D' B2"));
  const plan = solve(start, { method: "beginner" });
  const steps = stepsOf(plan);

  it("from any step, with a fix first, still ends where the plan ends", () => {
    for (const cursor of [0, 1, 5, Math.floor(steps.length / 2), steps.length - 1]) {
      const at = stateAfter(start, plan, cursor);
      // The cube one turn off, and the fix that undoes it.
      const real = applyMoves(at, parseAlg("D"));
      const rest = planFrom(plan, cursor, real, {
        kind: "fix",
        moves: parseAlg("D'"),
        algIds: [],
      });
      expect(rest.stages[0]!.kind).toBe("hold");
      expect(rest.stages[1]!.kind).toBe("fix");
      const end = stateAfter(real, rest, stepsOf(rest).length);
      expect(statesEqual(end, stateAfter(start, plan, steps.length))).toBe(true);
    }
  });

  it("nothing left: just the hold", () => {
    const end = stateAfter(start, plan, steps.length);
    expect(planFrom(plan, steps.length, end, null).stages.map((s) => s.kind)).toEqual(["hold"]);
  });
});
