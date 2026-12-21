import { applyMoves, parseAlg, solvedState } from "@solvepath/cube-core";
import { solve } from "@solvepath/solvers";
import { beforeEach, describe, expect, it } from "vitest";
import { stepsOf } from "./follow";
import { matchesCube, useSavedCube, type SavedFollow } from "./savedCube";

const KEY = "solvepath.solve.cube";
const start = "R U F' L2";
const plan = solve(applyMoves(solvedState(), parseAlg(start)), { method: "beginner" });
const follow: SavedFollow = { start, plan, cursor: 0 };

/** Loads the page's saved cube again, as a new visit would. */
async function visit(state: unknown) {
  localStorage.setItem(KEY, JSON.stringify({ version: 1, state }));
  await useSavedCube.persist.rehydrate();
  return useSavedCube.getState();
}

beforeEach(() =>
  useSavedCube.setState({ moves: "", fromScan: null, practice: null, follow: null }),
);

describe("the saved cube", () => {
  it("keeps a good plan", async () => {
    const saved = await visit({ moves: start, follow });
    expect(saved.moves).toBe(start);
    expect(saved.follow).toEqual(follow);
  });

  it.each([
    ["no plan", { start }],
    ["a plan with no stages", { start, plan: { goal: "solved" }, cursor: 0 }],
    [
      "a move that isn't one",
      {
        ...follow,
        plan: {
          ...plan,
          stages: [{ kind: "f2l", moves: [{ family: "Q", amount: 1 }], algIds: [] }],
        },
      },
    ],
    ["no way to hold it", { ...follow, plan: { ...plan, hold: { up: "Q", front: "F" } } }],
    ["a step past the end", { ...follow, cursor: 100_000 }],
    ["a start that isn't moves", { ...follow, start: "hello" }],
  ])("drops only the plan if it has %s", async (_, bad) => {
    const saved = await visit({ moves: start, follow: bad });
    expect(saved.follow).toBeNull();
    expect(saved.moves).toBe(start);
  });
});

describe("matchesCube", () => {
  const steps = stepsOf(plan).map((s) => s.move);

  it("is true for the cube the plan has reached", () => {
    const at = (cursor: number) =>
      applyMoves(solvedState(), [...parseAlg(start), ...steps.slice(0, cursor)]);
    expect(matchesCube(follow, at(0))).toBe(true);
    expect(matchesCube({ ...follow, cursor: 5 }, at(5))).toBe(true);
  });

  it("is false once the cube has changed", () => {
    expect(matchesCube(follow, solvedState())).toBe(false);
  });
});
