/**
 * Marking mode on a corner picture, as the live scan takes them (PLAN.md 5.8): the synthetic
 * camera draws a dot on every sticker of one color, and we check each sticker it sees. The
 * dots are a third of the sticker wide. Smaller ones (a quarter) are often missed on a
 * corner, where the camera sees each side at a slant: see the known gap below.
 */
import { applyMoves, facelets, parseAlg, solvedState, type CubeState } from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { cornerTemplate, fitCorner, sampleCorner } from "./corner";
import { toLab } from "./image";
import { isMarked } from "./mark";
import { cornerScene, DEFAULT_SCENE, renderScene, STICKERED_COLORS } from "./synthetic";

/** The 27 stickers of the corner in view, in reading order: `y` brings it to the front right. */
const SEEN = (state: CubeState) => facelets(applyMoves(state, parseAlg("y"))).slice(0, 27);

const BLACK: [number, number, number] = [20, 20, 22];
const WHITE: [number, number, number] = [245, 245, 240];
const LOOKS = ["R U F' L2 D B'", "L2 F R' D' B2 U"].flatMap((cube) =>
  (["stickerless", "stickered"] as const).flatMap((style) =>
    (["daylight", "warm"] as const).flatMap((lighting) =>
      [BLACK, WHITE].map((color) => ({ cube, style, lighting, color })),
    ),
  ),
);

/** Which stickers have a dot, and which the scan says have one (middles have no dot reading). */
function dots({ cube, style, lighting, color }: (typeof LOOKS)[number], size: number) {
  const state = applyMoves(solvedState(), parseAlg(cube));
  const image = toLab(
    renderScene({
      ...cornerScene(state),
      style,
      colors: style === "stickered" ? STICKERED_COLORS : DEFAULT_SCENE.colors,
      lighting,
      lightFrom: "front",
      dots: { face: "L", color, size },
    }),
  );
  // Fit and read the way the live scan does: helped by the hexagon guide.
  const template = cornerTemplate(image.width, image.height);
  const fit = fitCorner(image, { template, previous: null })!;
  const read = sampleCorner(image, fit, false, true).map((s) => isMarked(s.mark ?? 0));
  const isMiddle = (_: boolean, i: number) => i % 9 !== 4;
  const real = SEEN(state).map((f) => f === "L");
  return { read: read.filter(isMiddle), real: real.filter(isMiddle) };
}

describe("finding the dots on a corner", () => {
  for (const look of LOOKS) {
    const dot = look.color === BLACK ? "black" : "white";
    it(`${look.cube}: ${look.style}, ${look.lighting}, ${dot} dots a third wide`, () => {
      const { read, real } = dots(look, 0.33);
      expect(read).toEqual(real);
    });
  }

  it("never sees a dot that isn't there, however small the dots", () => {
    for (const look of LOOKS) {
      const { read, real } = dots(look, 0.25);
      expect(read.filter((seen, i) => seen && !real[i])).toEqual([]);
    }
  });

  it.fails("known gap: finds every dot a quarter wide", () => {
    for (const look of LOOKS) {
      const { read, real } = dots(look, 0.25);
      expect(read).toEqual(real);
    }
  });
});
