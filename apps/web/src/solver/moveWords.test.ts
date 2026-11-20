import { applyMoves, MOVE_FAMILIES, solvedState, type Move } from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { moveWay } from "./moveWords";

/** Facelet ranges: U 0-8, R 9-17, F 18-26, D 27-35, L 36-44, B 45-53. */
const FACE = { U: 0, R: 9, F: 18, D: 27, L: 36, B: 45 } as const;
const on = (face: keyof typeof FACE) => (pos: number) => pos >= FACE[face] && pos < FACE[face] + 9;

/** True if, after the move, some sticker that was on `from` is now on `to`. */
function goes(move: Move, from: keyof typeof FACE, to: keyof typeof FACE): boolean {
  const state = applyMoves(solvedState(), [move]);
  return [...state.keys()].some((pos) => on(to)(pos) && on(from)(state[pos]!));
}

describe("move words", () => {
  it("say the way the stickers really go, for every move", () => {
    for (const family of MOVE_FAMILIES) {
      for (const amount of [1, 3] as const) {
        const move = { family, amount };
        const way = moveWay(move);
        // Up: the front goes up to the top. Down: the front goes down. Left and right:
        // the front goes to that side. Clockwise: the top goes to the right side.
        const facts: Record<Exclude<typeof way, "twice">, boolean> = {
          up: goes(move, "F", "U"),
          down: goes(move, "F", "D"),
          left: goes(move, "F", "L"),
          right: goes(move, "F", "R"),
          clockwise: goes(move, "U", "R"),
          counterclockwise: goes(move, "U", "L"),
        };
        expect(way, `${family} ${amount}`).not.toBe("twice");
        if (way !== "twice") expect(facts[way], `${family} ${amount} goes ${way}`).toBe(true);
      }
      expect(moveWay({ family, amount: 2 })).toBe("twice");
    }
  });

  it("R is up, away from you; U is to the left; F is clockwise (the usual ones)", () => {
    expect(moveWay({ family: "R", amount: 1 })).toBe("up");
    expect(moveWay({ family: "L", amount: 1 })).toBe("down");
    expect(moveWay({ family: "U", amount: 1 })).toBe("left");
    expect(moveWay({ family: "D", amount: 1 })).toBe("right");
    expect(moveWay({ family: "F", amount: 1 })).toBe("clockwise");
    expect(moveWay({ family: "B", amount: 1 })).toBe("counterclockwise");
  });
});
