/**
 * Rescan scenarios (PLAN.md 6.8): on track, ahead and behind, one turn the wrong way,
 * the wrong face, a two-turn mistake, a cube held another way, and an unrelated cube.
 * Every cube here is made from solved by real moves (Rule 3).
 */
import {
  applyMoves,
  formatAlg,
  invertMoves,
  parseAlg,
  solvedState,
  statesEqual,
  type Move,
} from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { compareRescan, heldLike } from "./rescan";

const start = applyMoves(solvedState(), parseAlg("R U2 F' L D B2 R' U F2 D'"));
// The plan: some face turns and a whole-cube turn in the middle, like a real plan.
const steps = parseAlg("R U R' U' y F R F' L' U2 L B D");
const after = (k: number, extra = "") =>
  applyMoves(applyMoves(start, steps.slice(0, k)), parseAlg(extra));

describe("rescan", () => {
  it("on track: the cube is where the step expects", () => {
    expect(compareRescan(start, steps, 5, after(5))).toEqual({ kind: "on-track", cursor: 5 });
  });

  it("ahead or behind: jumps to the step the cube is at", () => {
    expect(compareRescan(start, steps, 3, after(7))).toEqual({ kind: "moved", cursor: 7, from: 3 });
    expect(compareRescan(start, steps, 9, after(2))).toEqual({ kind: "moved", cursor: 2, from: 9 });
    expect(compareRescan(start, steps, 0, after(steps.length))).toMatchObject({
      kind: "moved",
      cursor: steps.length,
    });
  });

  it("held another way, or scanned in the usual hold: still the same cube", () => {
    expect(compareRescan(start, steps, 8, after(8, "x2 y'"))).toEqual({
      kind: "on-track",
      cursor: 8,
    });
  });

  it("the last turn the wrong way: says so, and fixes it with a half turn", () => {
    // Step 3 is U' (the 4th move); the user did U instead.
    const real = applyMoves(after(3), parseAlg("U"));
    const result = compareRescan(start, steps, 4, real);
    expect(result).toMatchObject({ kind: "mistake", cursor: 4 });
    if (result.kind !== "mistake") return;
    expect(formatAlg(result.fix)).toBe("U2");
    expect(result.wrongWay && formatAlg([result.wrongWay])).toBe("U'");
  });

  it("the wrong face: one turn off, fixed by undoing it", () => {
    const real = after(6, "D");
    const result = compareRescan(start, steps, 6, real);
    expect(result).toMatchObject({ kind: "mistake", cursor: 6, wrongWay: null });
    if (result.kind === "mistake") expect(formatAlg(result.fix)).toBe("D'");
  });

  it("a two-turn mistake after a whole-cube turn: the fix is in the hold the step expects", () => {
    const real = after(9, "R2 B'");
    const result = compareRescan(start, steps, 9, real);
    expect(result).toMatchObject({ kind: "mistake", cursor: 9 });
    if (result.kind !== "mistake") return;
    expect(result.fix).toHaveLength(2);
    // Held the way step 9 expects, the fix brings the real cube to step 9 exactly.
    const held = heldLike(real, after(9));
    expect(statesEqual(applyMoves(held, result.fix), after(9))).toBe(true);
  });

  it("three turns off is still a mistake; held in the usual hold (as scanned) too", () => {
    const scanned = after(10, "F L' U2 x y");
    const result = compareRescan(start, steps, 10, scanned);
    expect(result).toMatchObject({ kind: "mistake", cursor: 10 });
    if (result.kind === "mistake") expect(result.fix).toHaveLength(3);
  });

  it("an unrelated cube: different (make a new plan)", () => {
    const other = applyMoves(solvedState(), parseAlg("F2 L' B U2 R D' F L2 U' B'"));
    expect(compareRescan(start, steps, 4, other)).toEqual({ kind: "different" });
  });

  it("the fix always gets back to a step, for many mistakes", () => {
    const turns: Move[] = parseAlg("R L U D F B R' L' U' D' F' B' R2 L2 U2 D2 F2 B2");
    for (let i = 0; i < turns.length; i += 1) {
      const k = i % (steps.length + 1);
      const mistake = [turns[i]!, turns[(i * 7 + 3) % turns.length]!];
      const real = applyMoves(after(k), mistake);
      const result = compareRescan(start, steps, k, real);
      if (result.kind === "on-track" || result.kind === "moved") continue;
      expect(result.kind).toBe("mistake");
      if (result.kind !== "mistake") continue;
      const held = heldLike(real, after(result.cursor));
      expect(statesEqual(applyMoves(held, result.fix), after(result.cursor))).toBe(true);
      expect(result.fix.length).toBeLessThanOrEqual(2);
      // Never longer than undoing the mistake.
      expect(result.fix.length).toBeLessThanOrEqual(invertMoves(mistake).length);
    }
  });
});
