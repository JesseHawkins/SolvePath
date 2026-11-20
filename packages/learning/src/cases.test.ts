import { blocksSolved, caseById } from "@solvepath/algs";
import {
  applyMoves,
  asSeen,
  cubieFromStickers,
  orientationOf,
  solvedState,
  statesEqual,
} from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { caseCube, showsCase } from "./cases";
import { seeded } from "./random";
import { heldUsual } from "./setup";
import { nameChoices, TRAINER_SET_IDS, TRAINER_SETS } from "./trainers";

describe("case trainers", () => {
  it("every OLL and PLL case cube is that case, and its setup makes it", () => {
    const random = seeded(5);
    for (const id of [...TRAINER_SETS.oll, ...TRAINER_SETS.pll]) {
      const cube = caseCube(id, random);
      const fromSetup = applyMoves(solvedState(), cube.setup);
      expect(statesEqual(fromSetup, heldUsual(cube.state))).toBe(true);
    }
  });

  it("every CMLL case cube is that case, with both blocks and every center home", () => {
    const random = seeded(8);
    for (const id of TRAINER_SETS.cmll) {
      for (let n = 0; n < 4; n++) {
        const cube = caseCube(id, random);
        const fromSetup = applyMoves(solvedState(), cube.setup);
        expect(statesEqual(fromSetup, heldUsual(cube.state))).toBe(true);
        const seen = cubieFromStickers(asSeen(cube.state));
        expect(blocksSolved(seen), id).toBe(true);
        expect(seen.centers).toEqual([0, 1, 2, 3, 4, 5]);
        // Yellow (the solved cube's D) on top, as you'd hold it.
        expect(orientationOf(cube.state).up).toBe("D");
        expect(showsCase(caseById(id)!, cube.state)).toBe(true);
      }
    }
  });

  it("a cube isn't taken for a different case", () => {
    const t = caseById("pll.t")!;
    expect(showsCase(t, solvedState())).toBe(false);
  });

  it("the 2-look sets are cases from the full sets", () => {
    for (const set of TRAINER_SET_IDS) {
      for (const id of TRAINER_SETS[set]) expect(caseById(id)).toBeDefined();
    }
    expect(TRAINER_SETS.pll).toHaveLength(21);
    expect(TRAINER_SETS.oll).toHaveLength(57);
    expect(TRAINER_SETS.ocll).toHaveLength(7);
    expect(TRAINER_SETS.epll).toHaveLength(4);
    expect(TRAINER_SETS.cmll).toHaveLength(42);
  });

  it("recognition choices: four different names, the answer among them", () => {
    const random = seeded(3);
    for (const set of TRAINER_SET_IDS) {
      const answer = TRAINER_SETS[set][0]!;
      const choices = nameChoices(set, answer, random);
      expect(choices).toHaveLength(4);
      expect(new Set(choices).size).toBe(4);
      expect(choices).toContain(answer);
    }
  });
});
