import { applyMoves, faceShown, solvedState } from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { mosaicTile } from "./mosaic";

describe("mosaic tiles", () => {
  it("reads a solved cube's faces", () => {
    expect(faceShown(solvedState(), "F", "U")).toBe("FFFFFFFFF");
    expect(faceShown(solvedState(), "U", "B")).toBe("UUUUUUUUU");
  });

  it("a solid face needs no moves", () => {
    expect(mosaicTile("FFFFFFFFF").moves).toEqual([]);
  });

  it.each(["UFUFFFUFU", "DDBBRDDBB"])(
    "finds short moves that show %s",
    (tile) => {
      const found = mosaicTile(tile);
      expect(found.front).toBe(tile[4]);
      expect(found.moves.length).toBeLessThanOrEqual(14);
      expect(found.moves.every((m) => "URFDLB".includes(m.family))).toBe(true);
      expect(faceShown(applyMoves(solvedState(), found.moves), found.front, found.top)).toBe(tile);
    },
    60_000,
  );
});
