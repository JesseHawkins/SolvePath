import { solvedCubie, stickersFromCubie, type CubieState } from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import type { MethodId } from "./plan";
import { solve } from "./solve";

const METHODS: MethodId[] = ["shortest", "beginner", "cfop2", "cfop", "roux", "zz"];
const swapped = (list: readonly number[]) => [list[1]!, list[0]!, ...list.slice(2)];
const good = solvedCubie();
// The only cubes here that don't come from legal moves: the point is that no moves make them.
const POPPED: [string, CubieState][] = [
  ["a twisted corner", { ...good, co: [1, ...good.co.slice(1)] }],
  ["a flipped edge", { ...good, eo: [1, ...good.eo.slice(1)] }],
  ["two swapped edges", { ...good, ep: swapped(good.ep) }],
];

describe("a cube no turns can solve", () => {
  for (const [what, cubie] of POPPED) {
    it.each(METHODS)(`${what}: %s says so`, (method) => {
      expect(() => solve(stickersFromCubie(cubie), { method })).toThrow(/No turns can solve/);
    });
  }
});
