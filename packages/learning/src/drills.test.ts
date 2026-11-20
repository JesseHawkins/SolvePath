import { easyScramble } from "@solvepath/algs";
import { applyMoves, solvedState, statesEqual } from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { DRILLS, drillById, drillSteps, isDrillState, makeDrill, methodStages } from "./drills";
import { moveCount, progressOf } from "@solvepath/solvers";
import { seeded } from "./random";
import { heldUsual } from "./setup";

describe("stage drills (made from solved by legal moves, PLAN.md 8.1)", () => {
  for (const def of DRILLS) {
    it(`${def.id}: earlier stages done, its stage not, and the setup makes it`, () => {
      const random = seeded(def.id.length * 97);
      let made = 0;
      for (let tries = 0; made < 6 && tries < 40; tries++) {
        const drill = makeDrill(def, easyScramble(25, random));
        if (!drill) continue;
        made++;
        expect(isDrillState(def, drill.state)).toBe(true);
        const fromSetup = applyMoves(solvedState(), drill.setup);
        expect(statesEqual(fromSetup, heldUsual(drill.state))).toBe(true);
        expect(isDrillState(def, fromSetup)).toBe(true);
        // "See it": the step's moves finish the step (and every part of it).
        const steps = drillSteps(def, drill.state)!;
        expect(steps.moves.length).toBeGreaterThan(0);
        const after = applyMoves(steps.held, steps.moves);
        if (def.lastPair) expect(progressOf(after, "U").f2l).toBe(true);
        const left = methodStages(def.method, after).filter((s) => s.kind === def.stage);
        expect(left.every((s) => moveCount(s.moves) === 0)).toBe(true);
      }
      expect(made).toBe(6);
    });
  }

  it("ids are unique and found", () => {
    expect(new Set(DRILLS.map((d) => d.id)).size).toBe(DRILLS.length);
    for (const d of DRILLS) expect(drillById(d.id)).toBe(d);
  });
});
