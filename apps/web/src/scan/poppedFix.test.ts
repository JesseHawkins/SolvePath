import { solvedCubie } from "@solvepath/cube-core";
import type { Popped } from "@solvepath/vision";
import { describe, expect, it } from "vitest";
import { poppedFixText } from "./poppedFix";

const WORDS = { U: "white", R: "red", F: "green", D: "yellow", L: "orange", B: "blue" } as const;
const word = (f: keyof typeof WORDS) => WORDS[f];

describe("the words for fixing a popped cube", () => {
  it("names a corner by its three colors and says which way to twist it", () => {
    const popped: Popped = {
      kind: "twisted-corner",
      pieces: [["U", "R", "F"]],
      positions: [8, 9, 20],
      from: "U",
      to: "F",
      fixed: solvedCubie(),
    };
    expect(poppedFixText(popped, word)).toEqual({
      key: "scanPage.popped.twist",
      values: { a: "white", b: "red", c: "green", from: "white", to: "green" },
    });
  });

  it("names an edge to flip, and two edges to swap", () => {
    const flip: Popped = {
      kind: "flipped-edge",
      pieces: [["U", "B"]],
      positions: [1, 46],
      from: null,
      to: null,
      fixed: solvedCubie(),
    };
    expect(poppedFixText(flip, word)).toEqual({
      key: "scanPage.popped.flip",
      values: { a: "white", b: "blue" },
    });
    const swap: Popped = {
      kind: "swapped-pieces",
      pieces: [
        ["U", "R"],
        ["D", "L"],
      ],
      positions: [5, 10, 30, 41],
      from: "U",
      to: "D",
      fixed: solvedCubie(),
    };
    expect(poppedFixText(swap, word).values).toEqual({
      a: "white",
      b: "red",
      c: "yellow",
      d: "orange",
      from: "white",
      to: "yellow",
    });
  });
});
