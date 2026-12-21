import {
  applyMoves,
  DEFAULT_PROFILE,
  FACES,
  parseAlg,
  solvedState,
  type Face,
} from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { hexToOklab, type Lab } from "./color";
import { CornerScanSession, EXTRA_SHARE } from "./cornersession";
import { guideTarget } from "./guide";
import { toLab, type RgbaImage } from "./image";
import { COACH_FRAMES, type LightAdvice } from "./light";
import {
  cornerScene,
  DEFAULT_SCENE,
  renderScene,
  sideScene,
  STICKERED_COLORS,
  type Lighting,
} from "./synthetic";

const scale = (
  img: RgbaImage,
  k: number,
  outside?: (x: number, y: number) => boolean,
): RgbaImage => {
  const d = new Uint8ClampedArray(img.data);
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4;
      const kk = outside && !outside(x, y) ? 1 : k;
      for (let c = 0; c < 3; c++) d[i + c] = d[i + c]! * kk;
    }
  return { ...img, data: d };
};

const KNOWN = Object.fromEntries(
  FACES.map((f) => [f, hexToOklab(DEFAULT_PROFILE.displayColors[DEFAULT_PROFILE.scheme[f]])]),
) as Record<Face, Lab>;

/** The tip the live scan gives after looking at this picture for a while. */
function tipFor(image: RgbaImage, start: "corners" | "faces"): LightAdvice | null {
  const scan = new CornerScanSession({ mirrored: false, knownColors: KNOWN, start });
  let tip: LightAdvice | null = null;
  for (let i = 0; i < COACH_FRAMES; i++) tip = scan.frame(toLab(image), i * 66).light;
  return tip;
}

/**
 * Every light the synthetic camera can make, on a corner and on one side, stickerless and
 * stickered, and the tip the live scan should give.
 *
 * Known gaps, run with `it.fails` (which breaks once one is fixed): the live scan looks at a
 * bigger part of the picture than light.ts was tuned on (light.test.ts). So on these
 * scenes a corner in too much light gets no tip, and a window behind is missed.
 */
describe("the lighting coach in a live scan", () => {
  const state = applyMoves(solvedState(), parseAlg("R U F' L2 D"));
  const { width, height } = DEFAULT_SCENE;
  const cases: [string, number, "all" | "room", Lighting, LightAdvice | null][] = [
    ["daylight", 1, "all", "daylight", null],
    ["glare (a small shine is fine)", 1, "all", "glare", null],
    ["a much darker room", 0.35, "all", "daylight", "dark"],
    ["too much light", 1.9, "all", "daylight", "bright"],
    ["a bright window behind", 2.6, "room", "daylight", "behind"],
    ["a yellow lamp", 1, "all", "warm", "warm"],
  ];
  for (const [pose, scene, start, share] of [
    ["a corner", cornerScene(state), "corners", 0.85],
    ["one side", sideScene(state), "faces", EXTRA_SHARE],
  ] as const) {
    const box = guideTarget(width, height, share);
    const outside = (x: number, y: number) =>
      x < box.x || x > box.x + box.width || y < box.y || y > box.y + box.height;
    for (const colors of [DEFAULT_SCENE.colors, STICKERED_COLORS]) {
      for (const [name, light, where, lighting, want] of cases) {
        const gap = want === "behind" || (want === "bright" && start === "corners");
        (gap ? it.fails : it)(
          `${pose}, ${colors === STICKERED_COLORS ? "stickered" : "stickerless"}: ${name} gives ${want ?? "no tip"}`,
          () => {
            const image = scale(
              renderScene({ ...scene, colors, lighting, lightFrom: "front" }),
              light,
              where === "room" ? outside : undefined,
            );
            expect(tipFor(image, start)).toBe(want);
          },
        );
      }
    }
  }
});
