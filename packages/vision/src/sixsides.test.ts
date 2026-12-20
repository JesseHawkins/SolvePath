/**
 * "Six sides" (chosen at the start) uses the same steps as the switch for low
 * light: each side asked for by its usual color, with the asked color on top.
 * Runs a synthetic camera through it, with the cube held different ways.
 */
import {
  applyMoves,
  DEFAULT_PROFILE,
  FACES,
  ORIENTATIONS,
  parseAlg,
  solvedState,
  statesEqual,
  type Face,
} from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { nameScannedColors, realCube } from "./check";
import { hexToOklab, type Lab } from "./color";
import { CornerScanSession, FACE_ORDER } from "./cornersession";
import { toLab } from "./image";
import { renderScene, sixSides } from "./synthetic";

const KNOWN = Object.fromEntries(
  FACES.map((f) => [f, hexToOklab(DEFAULT_PROFILE.displayColors[DEFAULT_PROFILE.scheme[f]])]),
) as Record<Face, Lab>;

function scan(cube: string, mirrored: boolean | "unknown") {
  const state = applyMoves(solvedState(), parseAlg(cube));
  const session = new CornerScanSession({ mirrored, knownColors: KNOWN, start: "faces" });
  const asked: string[] = [];
  sixSides(state, { seed: 3 }).frames.forEach((frame, i) => {
    const report = session.frame(toLab(renderScene(frame.scene)), (i * 1000) / 15);
    if (report.captured) asked.push(`${report.askColor ?? ""}`);
    if (i === 0) {
      expect(report.step).toBe("faces");
      expect(report.lowLight).toBe(false);
      expect(report.askColor).toBe("green");
      expect(report.askTopColor).toBe("white");
    }
  });
  return { state, session, asked };
}

describe("Six sides from the start", () => {
  for (const [cube, mirrored] of [
    ["R U R' F2 D L' B U2 R2 F' L D'", false],
    ["R U R' F2 D L' B U2 R2 F' L D' x2 y", "unknown"],
  ] as const) {
    it(`asks for each side by color and reads the real cube (${cube}, flip ${mirrored})`, () => {
      const { state, session } = scan(cube, mirrored);
      expect(session.step).toBe("done");
      const result = session.result();
      expect(result?.ok).toBe(true);
      if (!result?.ok) return;
      const real = realCube(result.state, nameScannedColors(result.faceColors));
      // The same cube (shown side by side by color, so in the hold the app asked for).
      expect(
        real !== null && ORIENTATIONS.some((o) => statesEqual(applyMoves(state, o.rotation), real)),
      ).toBe(true);
    }, 240_000);
  }

  it("asks in the same order as low light", () => {
    expect(FACE_ORDER).toEqual(["F", "R", "B", "L", "U", "D"]);
  });
});
