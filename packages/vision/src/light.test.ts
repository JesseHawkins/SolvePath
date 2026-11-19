import { applyMoves, parseAlg, solvedState } from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { guideTarget } from "./guide";
import { toLab, type RgbaImage } from "./image";
import { adviceFor, COACH_FRAMES, LightCoach, lightStats, type LightAdvice } from "./light";
import { DEFAULT_SCENE, renderScene, STICKERED_COLORS } from "./synthetic";

const corner = (() => {
  const a = Math.PI / 4,
    b = -0.6;
  const ry = [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)];
  const rx = [1, 0, 0, 0, Math.cos(b), -Math.sin(b), 0, Math.sin(b), Math.cos(b)];
  const m = (p: number[], q: number[]) =>
    [0, 1, 2].flatMap((r) =>
      [0, 1, 2].map(
        (c) => p[r * 3]! * q[c]! + p[r * 3 + 1]! * q[3 + c]! + p[r * 3 + 2]! * q[6 + c]!,
      ),
    );
  return m(rx, ry);
})();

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

/**
 * Every scene the synthetic camera can make, face on and corner on, stickerless and
 * stickered, and the tip the coach should give. The thresholds in light.ts were picked
 * from these numbers (M4): each problem is clearly apart from good light.
 */
describe("the lighting coach", () => {
  const state = applyMoves(solvedState(), parseAlg("R U F' L2 D"));
  const box = guideTarget(DEFAULT_SCENE.width, DEFAULT_SCENE.height);
  const outside = (x: number, y: number) =>
    x < box.x || x > box.x + box.width || y < box.y || y > box.y + box.height;
  const cases: [string, (img: RgbaImage) => RgbaImage, LightAdvice | null, string][] = [
    ["daylight", (i) => i, null, "daylight"],
    ["glare (a small shine is fine)", (i) => i, null, "glare"],
    ["a much darker room", (i) => scale(i, 0.35), "dark", "daylight"],
    ["too much light", (i) => scale(i, 1.9), "bright", "daylight"],
    ["a bright window behind", (i) => scale(i, 2.6, outside), "behind", "daylight"],
    ["a yellow lamp", (i) => i, "warm", "warm"],
  ];
  for (const [pose, matrix] of [
    ["face on", DEFAULT_SCENE.pose],
    ["corner on", corner],
  ] as const) {
    for (const colors of [DEFAULT_SCENE.colors, STICKERED_COLORS]) {
      for (const [name, change, want, lighting] of cases) {
        it(`${pose}, ${colors === STICKERED_COLORS ? "stickered" : "stickerless"}: ${name} gives ${want ?? "no tip"}`, () => {
          const image = change(
            renderScene({
              ...DEFAULT_SCENE,
              state,
              pose: matrix as typeof DEFAULT_SCENE.pose,
              colors,
              lighting: lighting as "daylight",
            }),
          );
          expect(adviceFor(lightStats(toLab(image), box))).toBe(want);
        });
      }
    }
  }

  it("shows a tip only once it has held, and clears it the same way (no flicker)", () => {
    const coach = new LightCoach();
    for (let i = 1; i < COACH_FRAMES; i++) expect(coach.next("dark")).toBeNull();
    expect(coach.next("dark")).toBe("dark");
    // A few good frames in a row don't clear it yet; a stray one doesn't change it.
    expect(coach.next(null)).toBe("dark");
    expect(coach.next("warm")).toBe("dark");
    for (let i = 1; i < COACH_FRAMES; i++) coach.next(null);
    expect(coach.next(null)).toBeNull();
  });
});
