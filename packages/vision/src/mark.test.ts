/**
 * Marking mode: finding the dots (PLAN.md 5.8). The synthetic camera draws a dot on
 * every sticker of one color; we check each sticker of the side it sees straight on,
 * in good light and in warm light (where red and orange get mixed up), stickerless and
 * stickered, black and white dots, a quarter to a third of the sticker wide (the size the
 * app asks for; a bigger dot hides the sticker's own color). Measured (M4): dotted stickers
 * read 0.2 to 0.5 of their patch as dot, plain ones 0, with the fit helped by the guide.
 */
import { applyMoves, FACES, facelets, parseAlg, solvedState } from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { colorDistance } from "./color";
import { fitGrid } from "./grid";
import { alignment, guideTarget } from "./guide";
import { toLab } from "./image";
import { isMarked, readMark } from "./mark";
import { sampleStickers } from "./sample";
import { DEFAULT_SCENE, renderScene, STICKERED_COLORS, type Lighting } from "./synthetic";

/** The side the camera sees straight on in the default scene (the user's back face). */
const SEEN = FACES.indexOf("B") * 9;

describe("finding the dots", () => {
  for (const cube of ["R U F' L2 D B'", "L2 F R' D' B2 U"]) {
    const state = applyMoves(solvedState(), parseAlg(cube));
    for (const style of ["stickerless", "stickered"] as const) {
      for (const lighting of ["daylight", "warm"] as Lighting[]) {
        for (const [dotName, color] of [
          ["black", [20, 20, 22]],
          ["white", [245, 245, 240]],
        ] as const) {
          for (const size of [0.25, 0.33]) {
            it(`${cube}: ${style}, ${lighting}, ${dotName} dots ${size} wide`, () => {
              const image = toLab(
                renderScene({
                  ...DEFAULT_SCENE,
                  state,
                  style,
                  colors: style === "stickered" ? STICKERED_COLORS : DEFAULT_SCENE.colors,
                  lighting,
                  dots: { face: "L", color: [...color], size },
                }),
              );
              // Fit the way the app does: helped by where the guide asks for the cube.
              const box = guideTarget(image.width, image.height);
              const fit = fitGrid(image, {
                box,
                hints: [
                  {
                    cx: image.width / 2,
                    cy: image.height / 2,
                    size: box.width,
                    aspect: 1,
                    angle: 0,
                  },
                ],
                prior: (pose) => 0.15 * alignment(pose, box),
              });
              expect(fit).not.toBeNull();
              const samples = sampleStickers(image, fit!.pose, true);
              const want = facelets(state)
                .slice(SEEN, SEEN + 9)
                .map((f) => f === "L");
              const got = samples.map((s) => isMarked(s.mark ?? 0));
              expect(got).toEqual(want);
            });
          }
        }
      }
    }
  }

  it("reads a sticker's own color, leaving the dot out", () => {
    const orange: [number, number, number] = [0.7, 0.12, 0.15];
    const black: [number, number, number] = [0.15, 0, 0];
    const pixels = Array.from({ length: 81 }, (_, i) => (i % 81 < 25 ? black : orange));
    const mark = readMark(pixels)!;
    expect(mark.marked).toBe(true);
    expect(colorDistance(mark.color, orange)).toBeLessThan(0.01);
    expect(readMark(Array.from({ length: 81 }, () => orange))!.marked).toBe(false);
    // Something covering all of it (a finger) isn't a dot.
    expect(readMark(Array.from({ length: 81 }, () => black))!.marked).toBe(false);
  });
});
