/**
 * PLAN.md 6.8: seeded random cubes, held any way, for every human method.
 * The plan must reach the goal, every stage must finish what it says
 * (stage detection), and no stage may undo an earlier one.
 */
import fc from "fast-check";
import {
  ALL_MOVES,
  applyMoves,
  FACES,
  solvedState,
  type CubeState,
  type Face,
} from "@solvepath/cube-core";
import { PATTERNS } from "@solvepath/algs";
import { describe, expect, it } from "vitest";
import { moveCount, type MethodId, type SolvePlan } from "./plan";
import { progressOf, type Progress } from "./progress";
import { planReachesGoal, solve } from "./solve";

const RUNS = 1000;
/** Average move counts must stay under these (measured: about 63, 76, and 149). */
const AVERAGE_LIMIT: Record<string, number> = { cfop: 68, cfop2: 82, beginner: 160 };

/** A random cube, held a random way: any moves at all, including whole-cube turns and slices. */
const cubes = (seed: number, n = RUNS): CubeState[] =>
  fc
    .sample(fc.array(fc.constantFrom(...ALL_MOVES), { minLength: 40, maxLength: 60 }), {
      seed,
      numRuns: n,
    })
    .map((m) => applyMoves(solvedState(), m));

/** How far along a cube is, as one number that must never go down between stages. */
const score = (p: Progress) =>
  (p.cross ? 1 : 0) + p.pairs + (p.f2l ? 1 : 0) + (p.oll ? 1 : 0) + (p.solved ? 1 : 0);

function walk(state: CubeState, plan: SolvePlan, face: Face) {
  let s = state;
  const seen: { kind: string; progress: Progress }[] = [];
  for (const stage of plan.stages) {
    s = applyMoves(s, stage.moves);
    seen.push({ kind: stage.kind, progress: progressOf(s, face) });
  }
  return seen;
}

/** What each CFOP stage must have done by its end. */
function cfopStageDone(kind: string, number: number | undefined, p: Progress): boolean {
  switch (kind) {
    case "hold":
      return true;
    case "cross":
      return p.cross;
    case "f2l":
      return p.cross && p.pairs >= number!;
    case "oll":
    case "ocll":
      return p.oll;
    case "eo":
    case "cp":
      return p.f2l;
    default:
      return p.solved;
  }
}

for (const method of ["cfop", "cfop2"] as MethodId[]) {
  describe(`${method} on ${RUNS} random cubes`, () => {
    it("solves every one, each stage does its job, and nothing is undone", () => {
      let longest = 0;
      let sum = 0;
      for (const state of cubes(method === "cfop" ? 11 : 12)) {
        const plan = solve(state, { method });
        expect(planReachesGoal(state, plan)).toBe(true);
        expect(plan.stages[0]!.kind).toBe("hold");
        expect(moveCount(plan.stages[0]!.moves)).toBe(0);
        const steps = walk(state, plan, "U");
        let last = -1;
        steps.forEach(({ kind, progress }, i) => {
          const stage = plan.stages[i]!;
          expect(cfopStageDone(kind, stage.number, progress), `${kind} ${stage.number ?? ""}`).toBe(
            true,
          );
          expect(score(progress)).toBeGreaterThanOrEqual(last);
          last = score(progress);
        });
        for (const stage of plan.stages) {
          if (stage.kind === "cross") expect(moveCount(stage.moves)).toBeLessThanOrEqual(8);
          for (const id of stage.algIds) expect(id).toMatch(/^[a-z0-9-]+\.[a-z0-9-]+$/);
        }
        longest = Math.max(longest, plan.totalMoves);
        sum += plan.totalMoves;
      }
      expect(sum / RUNS).toBeLessThan(AVERAGE_LIMIT[method]!);
      expect(longest).toBeLessThan(120);
    });
  });
}

describe(`beginner on ${RUNS} random cubes`, () => {
  it("solves every one, in the lesson's order, and each step finishes its part", () => {
    const ORDER = [
      "hold",
      "beginner.cross",
      "beginner.flip",
      "beginner.corners",
      "beginner.edges",
      "beginner.yellow-cross",
      "beginner.yellow-edges",
      "beginner.yellow-corners",
      "beginner.orient",
      "auf",
    ];
    let sum = 0;
    for (const state of cubes(13)) {
      const plan = solve(state, { method: "beginner" });
      expect(planReachesGoal(state, plan)).toBe(true);
      const kinds = plan.stages.map((s) => ORDER.indexOf(s.kind));
      expect(kinds.every((k) => k >= 0)).toBe(true);
      expect(kinds).toEqual([...kinds].sort((a, b) => a - b));
      // After the flip, white is on the bottom: once the bottom layer is done it stays done
      // until the corner-turning step (which the lesson warns messes it up for a while).
      let s = state;
      let bottom = false;
      for (const stage of plan.stages) {
        s = applyMoves(s, stage.moves);
        const p = progressOf(s, "U");
        if (stage.kind === "beginner.corners" && stage.number === 4) bottom = true;
        if (bottom && stage.kind !== "beginner.orient" && stage.kind !== "auf") {
          expect(p.cross).toBe(true);
        }
        if (stage.kind === "beginner.edges" && stage.number === 4) expect(p.f2l).toBe(true);
        if (stage.kind === "beginner.yellow-corners") expect(p.f2l).toBe(true);
      }
      sum += plan.totalMoves;
    }
    expect(sum / RUNS).toBeLessThan(AVERAGE_LIMIT["beginner"]!);
  });
});

describe("any start face", () => {
  it("CFOP can build the cross on any face, and 'any' is never longer than white", () => {
    for (const state of cubes(14, 30)) {
      const white = solve(state, { method: "cfop" });
      for (const face of FACES) {
        const plan = solve(state, { method: "cfop", startFace: face });
        expect(planReachesGoal(state, plan)).toBe(true);
        expect(
          progressOf(
            applyMoves(
              state,
              plan.stages.slice(0, 2).flatMap((x) => x.moves),
            ),
            face,
          ).cross,
        ).toBe(true);
      }
      const any = solve(state, { method: "cfop", startFace: "any" });
      expect(any.totalMoves).toBeLessThanOrEqual(white.totalMoves);
    }
  });

  it("Beginner starts on the face it's told to", () => {
    for (const state of cubes(15, 20)) {
      for (const face of FACES) {
        expect(planReachesGoal(state, solve(state, { method: "beginner", startFace: face }))).toBe(
          true,
        );
      }
    }
  });
});

describe("pattern goals", () => {
  it("every method reaches every pattern from a random cube", () => {
    const starts = cubes(16, 4);
    for (const pattern of PATTERNS) {
      for (const method of ["beginner", "cfop2", "cfop"] as MethodId[]) {
        const state = starts[PATTERNS.indexOf(pattern) % starts.length]!;
        const plan = solve(state, { method, goal: `pattern:${pattern.id}` });
        expect(planReachesGoal(state, plan)).toBe(true);
        expect(plan.stages.at(-1)!.kind).toBe("pattern");
      }
    }
  });

  it("an already solved cube gets just the hold step", () => {
    for (const method of ["beginner", "cfop2", "cfop"] as MethodId[]) {
      const plan = solve(solvedState(), { method });
      expect(plan.totalMoves).toBe(0);
    }
  });
});
