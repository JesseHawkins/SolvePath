import { applyMoves, faceShown, parseAlg, solvedState } from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { goalById } from "./data";
import { MOSAIC_MAX_CUBES, MOSAICS, mosaicGoalId, mosaicPart } from "./mosaics";

describe("mosaics", () => {
  it("has the pictures, all different, none bigger than the limit", () => {
    expect(MOSAICS.map((m) => m.id)).toEqual([
      "mosaic.heart",
      "mosaic.smiley",
      "mosaic.diamond",
      "mosaic.arrow",
      "mosaic.hi",
      "mosaic.exclamation",
    ]);
    expect(new Set(MOSAICS.map((m) => m.picture.join("/"))).size).toBe(MOSAICS.length);
  });

  for (const m of MOSAICS) {
    it(`${m.id}: each cube's moves show its part of the picture`, () => {
      expect(m.picture.length % 3).toBe(0);
      for (const row of m.picture) expect(row).toMatch(new RegExp(`^[URFDLB]{${m.columns * 3}}$`));
      const cubes = (m.picture.length / 3) * m.columns;
      expect(cubes).toBeGreaterThanOrEqual(2);
      expect(cubes).toBeLessThanOrEqual(MOSAIC_MAX_CUBES);
      expect(m.tiles).toHaveLength(cubes);
      m.tiles.forEach((tile, i) => {
        const part = mosaicPart(m, i);
        expect(tile.front).toBe(part[4]);
        const moves = parseAlg(tile.moves);
        // Plain face turns only, short enough to do by hand.
        expect(moves.every((x) => "URFDLB".includes(x.family))).toBe(true);
        expect(moves.length).toBeLessThanOrEqual(14);
        expect(faceShown(applyMoves(solvedState(), moves), tile.front, tile.top)).toBe(part);
        expect(goalById(mosaicGoalId(m, i + 1))?.moves).toBe(tile.moves);
      });
    });
  }

  it("goal ids", () => {
    expect(goalById("mosaic.heart.9")).toBeUndefined();
    expect(goalById("mosaic.nope.1")).toBeUndefined();
    expect(goalById("pattern.superflip")?.id).toBe("pattern.superflip");
  });
});
