/**
 * Marking mode in the cube assembly (PLAN.md 5.8): red and orange look the same (a warm
 * lamp), so the colors alone can't tell them apart. With a dot on every orange sticker,
 * the scan gets the cube right.
 */
import {
  applyMoves,
  facelets,
  parseAlg,
  solvedState,
  statesEqual,
  type Face,
} from "@solvepath/cube-core";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { faceMoves } from "../../cube-core/src/test/arbitraries";
import type { Lab } from "./color";
import { dotFor, mixedUpPair } from "./mark";
import { COLOR, mirrorCorner, noisy, TURNS } from "./test/readings";
import { assembleTwoCorners, type CornerReading } from "./twocorner";

/** Red and orange almost the same (orange's face is L in the usual colors). */
const WARM: Record<Face, Lab> = { ...COLOR, L: [COLOR.R[0] + 0.01, COLOR.R[1], COLOR.R[2] + 0.01] };
const DOTTED: Face = "L";

function readings(state: ReturnType<typeof solvedState>, seed: number, dots: boolean) {
  const noise = noisy(seed);
  const read = (s: ReturnType<typeof solvedState>): CornerReading => {
    const labels = facelets(s).slice(0, 27);
    const normal = labels.map((f) => noise(WARM[f]));
    const shares = labels.map((f) => (f === DOTTED ? 0.3 : 0));
    const flippedShares = mirrorCorner(shares.map((m) => [m, 0, 0] as Lab)).map((c) => c[0]);
    return {
      normal,
      flipped: mirrorCorner(normal),
      ...(dots ? { normalMarks: shares, flippedMarks: flippedShares } : {}),
    };
  };
  return [read(state), read(applyMoves(state, TURNS[1]!))] as [CornerReading, CornerReading];
}

describe("marking mode", () => {
  it("dots tell the two look-alike colors apart", () => {
    fc.assert(
      fc.property(faceMoves(12), fc.integer({ min: 1, max: 1000 }), (moves, seed) => {
        const state = applyMoves(solvedState(), moves);
        const result = assembleTwoCorners({
          corners: readings(state, seed, true),
          mirrored: false,
          knownColors: WARM,
          markedColor: WARM[DOTTED],
        });
        expect(result.ok && statesEqual(result.state, state)).toBe(true);
      }),
      { numRuns: 40 },
    );
  });

  // Found by the random test above, and by 48,000 random cubes. With only five clearly
  // different colors, noise picked where the sixth group started, and white or yellow got
  // mixed into both look-alike groups.
  it.each([
    ["R' B F R2 B2 B2 R", 107],
    ["D'", 840],
    ["F2", 456],
    ["R2 D2 L", 208],
    ["U' U2", 894],
  ])("a third color never gets mixed into the look-alike pair (%s, noise %i)", (moves, seed) => {
    const state = applyMoves(solvedState(), parseAlg(moves));
    const result = assembleTwoCorners({
      corners: readings(state, seed, true),
      mirrored: false,
      knownColors: WARM,
      markedColor: WARM[DOTTED],
    });
    expect(result.ok && statesEqual(result.state, state)).toBe(true);
  });

  it("without the dots, the same cubes often come out wrong (so the dots are what helps)", () => {
    let wrong = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const state = applyMoves(
        solvedState(),
        parseAlg(`R U F' L2 D B${seed % 2 ? "" : "'"} R2 U'`),
      );
      const result = assembleTwoCorners({
        corners: readings(state, seed, false),
        mirrored: false,
        knownColors: WARM,
      });
      if (!result.ok || !statesEqual(result.state, state)) wrong++;
    }
    expect(wrong).toBeGreaterThan(5);
  });

  it("a half-seen dot is settled by the rule of nine of each color", () => {
    const state = applyMoves(solvedState(), parseAlg("R U F' L2 D B R2 U'"));
    const [a, b] = readings(state, 7, true);
    // One dot read faintly (glare on it, say).
    const faint = a.normalMarks!.map((m) => m ?? 0);
    const i = faint.findIndex((m) => m > 0);
    faint[i] = 0.05;
    const result = assembleTwoCorners({
      corners: [{ ...a, normalMarks: faint }, b],
      mirrored: false,
      knownColors: WARM,
      markedColor: WARM[DOTTED],
    });
    expect(result.ok && statesEqual(result.state, state)).toBe(true);
  });

  it("finds the two colors a scan mixed up, from its doubts and the user's fixes", () => {
    const state = applyMoves(solvedState(), parseAlg("R U F' L2 D B R2 U'"));
    const result = assembleTwoCorners({
      corners: readings(state, 3, false),
      mirrored: false,
      knownColors: WARM,
    });
    if (!result.ok) throw new Error("no cube");
    const clean = { ...result, doubtful: [] };
    expect(mixedUpPair(clean)).toBeNull();
    expect(mixedUpPair(clean, [{ from: "R", to: "L" }])).toBeNull();
    expect(
      mixedUpPair(clean, [
        { from: "R", to: "L" },
        { from: "L", to: "R" },
      ]),
    ).toEqual(["L", "R"]);
  });

  it("suggests a dot that stands out from both look-alike colors", () => {
    expect(dotFor(COLOR.U, COLOR.D)).toBe("black"); // white and yellow
    expect(dotFor(COLOR.R, COLOR.L)).toBe("black"); // red and orange
    expect(dotFor([0.3, -0.02, -0.1], [0.35, -0.1, 0.05])).toBe("white"); // dark blue and green
  });
});
