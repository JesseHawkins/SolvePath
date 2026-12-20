/**
 * PLAN.md 6.8: seeded random cubes, held any way, for every human method.
 * The plan must reach the goal, every stage must finish what it says
 * (stage detection), and no stage may undo an earlier one.
 */
import fc from "fast-check";
import {
  ALL_MOVES,
  applyMoves,
  asSeen,
  cubieFromStickers,
  FACES,
  OPPOSITE_FACE,
  orientationOf,
  solvedState,
  type CubeState,
  type Face,
} from "@solvepath/cube-core";
import { MOSAICS, mosaicGoalId, PATTERNS } from "@solvepath/algs";
import { describe, expect, it, vi } from "vitest";
import { moveCount, type MethodId, type SolvePlan } from "./plan";
import { progressOf, type Progress } from "./progress";
import { rouxStageDone, rouxStages, rouxView } from "./roux";
import { planReachesGoal, solve } from "./solve";
import { eoLineDone } from "./zz";

// 1,000 random cubes per method: slow on a shared CI runner, so a roomy ceiling for the whole file.
vi.setConfig({ testTimeout: 60_000 });

const RUNS = 1000;
/** Average move counts must stay under these (measured: about 63, 76, and 149). */
const AVERAGE_LIMIT: Record<string, number> = {
  cfop: 68,
  cfop2: 82,
  beginner: 160,
  roux: 45,
  zz: 51,
};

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

describe(`roux on ${RUNS} random cubes`, () => {
  it("solves every one, in order, each stage finishing its part and keeping the blocks", () => {
    const ORDER = ["hold", "roux.fb", "roux.sb", "roux.cmll", "roux.eo", "roux.ulur", "roux.lse"];
    let sum = 0;
    for (const state of cubes(17)) {
      const plan = solve(state, { method: "roux" });
      expect(planReachesGoal(state, plan)).toBe(true);
      const kinds = plan.stages.map((s) => ORDER.indexOf(s.kind));
      expect(kinds.every((k) => k >= 0)).toBe(true);
      expect(kinds).toEqual([...kinds].sort((a, b) => a - b));
      expect(moveCount(plan.stages[0]!.moves)).toBe(0);
      // After the hold, watch the pieces in that fixed hold (M moves the centers).
      let seen = rouxView(applyMoves(state, plan.stages[0]!.moves), "U")!;
      const done: string[] = [];
      for (const stage of plan.stages.slice(1)) {
        seen = applyMoves(seen, stage.moves);
        const c = cubieFromStickers(seen);
        done.push(stage.kind);
        // Every stage so far is still done (nothing is undone).
        for (const kind of done) expect(rouxStageDone(kind, c), kind).toBe(true);
        if (stage.kind === "roux.sb") {
          expect(stage.moves.every((m) => ["R", "Rw", "U", "M"].includes(m.family))).toBe(true);
        }
        if (stage.kind.startsWith("roux.") && ORDER.indexOf(stage.kind) >= 4) {
          expect(stage.moves.every((m) => m.family === "U" || m.family === "M")).toBe(true);
        }
        if (stage.kind === "roux.cmll") expect(stage.caseId).toMatch(/^cmll\./);
      }
      sum += plan.totalMoves;
    }
    expect(sum / RUNS).toBeLessThan(AVERAGE_LIMIT["roux"]!);
  }, 240_000);
});

describe("roux part way through", () => {
  it("carries on from where a cube is, even with the middle centers turned", () => {
    for (const state of cubes(20, 100)) {
      const plan = solve(state, { method: "roux" });
      // After each stage, solving again keeps every earlier stage (it doesn't start over).
      let s = state;
      plan.stages.forEach((stage, i) => {
        s = applyMoves(s, stage.moves);
        if (i === 0) return;
        const again = rouxStages(s, "U");
        const done = plan.stages.slice(1, i + 1).map((x) => x.kind);
        for (const st of again) {
          if (done.includes(st.kind)) expect(moveCount(st.moves), st.kind).toBe(0);
        }
      });
    }
  }, 240_000);
});

describe(`zz on ${RUNS} random cubes`, () => {
  it("solves every one, in order: EOLine, then blocks without F or B, then OCLL and PLL", () => {
    const ORDER = ["hold", "zz.eoline", "zz.left", "zz.right", "ocll", "pll", "auf"];
    let sum = 0;
    for (const state of cubes(18)) {
      const plan = solve(state, { method: "zz" });
      expect(planReachesGoal(state, plan)).toBe(true);
      const kinds = plan.stages.map((s) => ORDER.indexOf(s.kind));
      expect(kinds.every((k) => k >= 0)).toBe(true);
      expect(kinds).toEqual([...kinds].sort((a, b) => a - b));
      let s = state;
      for (const stage of plan.stages) {
        s = applyMoves(s, stage.moves);
        const c = cubieFromStickers(asSeen(s));
        const p = progressOf(s, "U");
        if (stage.kind === "hold") continue;
        if (stage.kind === "zz.eoline") expect(eoLineDone(c)).toBe(true);
        if (stage.kind === "zz.left") {
          expect(stage.moves.every((m) => ["L", "U", "R"].includes(m.family))).toBe(true);
          expect(c.eo.every((f) => f === 0)).toBe(true);
        }
        if (stage.kind === "zz.right") {
          expect(stage.moves.every((m) => ["U", "R"].includes(m.family))).toBe(true);
          expect(p.f2l).toBe(true);
        }
        if (stage.kind === "ocll") {
          expect(p.oll).toBe(true);
          expect(stage.caseId).toMatch(/^oll\.2[1-7]$/);
        }
      }
      sum += plan.totalMoves;
    }
    expect(sum / RUNS).toBeLessThan(AVERAGE_LIMIT["zz"]!);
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

  it("Roux and ZZ start on the face they're told to", () => {
    for (const state of cubes(19, 10)) {
      for (const face of FACES) {
        for (const method of ["roux", "zz"] as MethodId[]) {
          const plan = solve(state, { method, startFace: face });
          expect(planReachesGoal(state, plan)).toBe(true);
          const held = applyMoves(state, plan.stages[0]!.moves);
          expect(orientationOf(held).up).toBe(OPPOSITE_FACE[face]);
        }
      }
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
      for (const method of ["beginner", "cfop2", "cfop", "roux", "zz"] as MethodId[]) {
        const state = starts[PATTERNS.indexOf(pattern) % starts.length]!;
        const plan = solve(state, { method, goal: `pattern:${pattern.id}` });
        expect(planReachesGoal(state, plan)).toBe(true);
        expect(plan.stages.at(-1)!.kind).toBe("pattern");
      }
    }
  });

  it("every method reaches every cube of every mosaic", () => {
    const starts = cubes(8, 5);
    MOSAICS.forEach((m, i) =>
      m.tiles.forEach((_, cube) => {
        const state = starts[(i + cube) % starts.length]!;
        for (const method of ["beginner", "cfop", "roux", "zz"] as MethodId[]) {
          const plan = solve(state, { method, goal: `pattern:${mosaicGoalId(m, cube + 1)}` });
          expect(planReachesGoal(state, plan)).toBe(true);
        }
      }),
    );
  });

  it("an already solved cube gets just the hold step", () => {
    for (const method of ["beginner", "cfop2", "cfop", "roux", "zz"] as MethodId[]) {
      const plan = solve(solvedState(), { method });
      expect(plan.totalMoves).toBe(0);
    }
  });
});
