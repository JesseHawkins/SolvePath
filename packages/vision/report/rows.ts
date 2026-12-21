/**
 * The scans in the accuracy report (PLAN.md 5.11). They run in parts, side by side
 * (vitest.config.ts). Each part leaves its rows in test-results/vision/. Then
 * tools/vision-report.ts writes the report and compares it with the baseline.
 */
import fs from "node:fs";
import path from "node:path";
import {
  applyMoves,
  DEFAULT_PROFILE,
  FACES,
  parseAlg,
  solvedState,
  type Face,
} from "@solvepath/cube-core";
import type { VisionRow } from "../../../tools/vision-report";
import { nameScannedColors, sameCube } from "../src/check";
import { hexToOklab, type Lab } from "../src/color";
import type { CornerSessionOptions } from "../src/cornersession";
import type { TwoCornerResult } from "../src/twocorner";
import {
  scanLikeAPerson,
  STICKERED_COLORS,
  STICKERLESS_COLORS,
  type CubeStyle,
  type Lighting,
  type SceneSpec,
} from "../src/synthetic";

export const ROOT = path.resolve(import.meta.dirname, "../../..");

/** The usual colors, as the app gives them to a scan. */
export const KNOWN = Object.fromEntries(
  FACES.map((f) => [f, hexToOklab(DEFAULT_PROFILE.displayColors[DEFAULT_PROFILE.scheme[f]])]),
) as Record<Face, Lab>;

const SCRAMBLES = [
  "R U R' F2 D L' B U2 R2 F' L D'",
  "D2 B' L2 U F' R2 D' B L' U2 R F2",
  "F R' U2 L B2 D' R F' U L2 B D2",
  "L' D R2 B' U' F2 L U R' D2 F B'",
];

export function readRight(result: TwoCornerResult | null, scramble: string): boolean {
  if (!result?.ok) return false;
  const real = applyMoves(solvedState(), parseAlg(scramble));
  return sameCube(result.state, nameScannedColors(result.faceColors), real);
}

/**
 * One synthetic scan for each cube style, light, and flip of the picture (16 in all).
 * `part` (0 to 3) picks a quarter of them.
 */
export function syntheticRows(
  options: Pick<CornerSessionOptions, "start">,
  scene: Pick<SceneSpec, "lightFrom"> & { stickerColors?: boolean },
  part: number,
): VisionRow[] {
  const rows: VisionRow[] = [];
  let k = -1;
  for (const style of ["stickerless", "stickered"] as CubeStyle[]) {
    for (const lighting of ["daylight", "warm", "dim", "glare"] as Lighting[]) {
      for (const flipped of [false, true]) {
        k++;
        if (Math.floor(k / 4) !== part) continue;
        const scramble = SCRAMBLES[k % SCRAMBLES.length]!;
        const colors =
          style === "stickered" && scene.stickerColors ? STICKERED_COLORS : STICKERLESS_COLORS;
        const run = scanLikeAPerson(
          applyMoves(solvedState(), parseAlg(scramble)),
          {
            seed: 101 + k,
            turn: k % 3,
            scene: { style, lighting, flipped, colors, lightFrom: scene.lightFrom },
          },
          { mirrored: flipped, knownColors: KNOWN, ...options },
        );
        rows.push({
          name: `${style}, ${lighting}${flipped ? ", flipped feed" : ""}`,
          pictures: run.captures.length,
          oneByOne: run.scan.lowLight,
          finished: run.scan.step === "done",
          cube: readRight(run.result, scramble),
          // The app is sure when nothing is close and no square is outlined as doubtful.
          sure: run.result?.ok === true && !run.result.unsure && run.result.doubtful.length === 0,
          ms: run.msPerFrame,
        });
      }
    }
  }
  return rows;
}

export function saveRows(group: string, rows: VisionRow[], note = ""): void {
  const out = path.join(ROOT, "test-results/vision");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, `${group}.json`), JSON.stringify({ rows, note }, null, 2));
}
