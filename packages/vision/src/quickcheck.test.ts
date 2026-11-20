import {
  applyMoves,
  DEFAULT_PROFILE,
  FACES,
  facelets,
  parseAlg,
  solvedState,
  type Face,
  type StickerColor,
} from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import type { Lab } from "./color";
import { CornerScanSession } from "./cornersession";
import { toLab } from "./image";
import { profileLooks } from "./profile";
import { checkBackFace } from "./quickcheck";
import { renderScene, sixSides } from "./synthetic";
import { noisy } from "./test/readings";

const looks = profileLooks(DEFAULT_PROFILE);
const backOf = (moves: string): StickerColor[] =>
  facelets(applyMoves(solvedState(), parseAlg(moves)))
    .slice(45, 54)
    .map((f) => DEFAULT_PROFILE.scheme[f]);

/** What the camera shows: the B side's colors, a little dim and noisy, mirrored or not. */
function shot(colors: StickerColor[], mirrored: boolean, seed = 3): (Lab | null)[] {
  const noise = noisy(seed);
  const dim = (c: Lab): Lab => [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8];
  const grid = colors.map((c) => noise(dim(looks[c])));
  if (!mirrored) return grid;
  return [0, 1, 2].flatMap((row) => [2, 1, 0].map((col) => grid[row * 3 + col]!));
}

describe("quick check", () => {
  const moves = "R U R' F2 D L'";
  const expected = backOf(moves);

  it("looks right when the side matches, mirrored or not, flip known or not", () => {
    for (const mirrored of [false, true]) {
      expect(
        checkBackFace(shot(expected, mirrored), expected, DEFAULT_PROFILE, mirrored).match,
      ).toBe(true);
      expect(
        checkBackFace(shot(expected, mirrored), expected, DEFAULT_PROFILE, "unknown").match,
      ).toBe(true);
    }
  });

  it("says something's different when the cube had another turn", () => {
    const other = backOf(`${moves} B`);
    expect(checkBackFace(shot(other, false), expected, DEFAULT_PROFILE, false).match).toBe(false);
  });

  it("can't tell with most squares hidden", () => {
    const hidden = shot(expected, false).map((c, i) => (i < 4 ? null : c));
    expect(checkBackFace(hidden, expected, DEFAULT_PROFILE, false).match).toBeNull();
  });

  it("a few hidden squares are fine", () => {
    const some = shot(expected, false).map((c, i) => (i === 0 ? null : c));
    expect(checkBackFace(some, expected, DEFAULT_PROFILE, false).match).toBe(true);
  });
});

describe("quick check on the synthetic camera", () => {
  it("takes one picture of the side facing the camera, then it's done", () => {
    const state = applyMoves(solvedState(), parseAlg("R U R' F2 D L' B U2"));
    const known = Object.fromEntries(
      FACES.map((f) => [f, looks[DEFAULT_PROFILE.scheme[f]]]),
    ) as Record<Face, Lab>;
    const session = new CornerScanSession({
      mirrored: false,
      knownColors: known,
      checkFace: { color: "green", topColor: "white" },
    });
    // The clip shows the green side first, with white on top: the cube turned
    // halfway around (y2), so green is where the camera looks.
    let first = true;
    for (const [i, frame] of sixSides(state, { seed: 3 }).frames.entries()) {
      const report = session.frame(toLab(renderScene(frame.scene)), (i * 1000) / 15);
      if (first) {
        expect(report.askColor).toBe("green");
        expect(report.askTopColor).toBe("white");
        first = false;
      }
      if (session.step === "done") break;
    }
    expect(session.step).toBe("done");
    const shot = session.faceShots.B;
    expect(shot).toBeDefined();
    const expected = facelets(applyMoves(state, parseAlg("y2")))
      .slice(45, 54)
      .map((f) => DEFAULT_PROFILE.scheme[f]);
    expect(checkBackFace(shot!, expected, DEFAULT_PROFILE, false).match).toBe(true);
    // And one turn later it's different.
    const later = facelets(applyMoves(state, parseAlg("F y2")))
      .slice(45, 54)
      .map((f) => DEFAULT_PROFILE.scheme[f]);
    expect(checkBackFace(shot!, later, DEFAULT_PROFILE, false).match).toBe(false);
  }, 60_000);
});
