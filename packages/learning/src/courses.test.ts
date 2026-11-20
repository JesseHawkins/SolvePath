import { BEGINNER, caseById, TWO_LOOK } from "@solvepath/algs";
import { describe, expect, it } from "vitest";
import { COURSES, LESSONS, lessonById } from "./courses";
import { drillById } from "./drills";
import { TRAINER_SETS } from "./trainers";

const KNOWN_ALGS = new Set([
  ...BEGINNER.map((a) => a.id),
  ...TWO_LOOK.edgeOrientation.map((a) => a.id),
  ...TWO_LOOK.cornerPermutation.map((a) => a.id),
]);

describe("courses", () => {
  it("go Notation, Beginner, 2-Look CFOP, Full CFOP, then Roux and ZZ", () => {
    expect(COURSES.map((c) => c.id)).toEqual([
      "notation",
      "beginner",
      "cfop2",
      "cfop",
      "roux",
      "zz",
    ]);
  });

  it("every lesson's algorithms, drill, and trainer exist", () => {
    for (const lesson of LESSONS) {
      expect(lessonById(lesson.id)).toBe(lesson);
      for (const id of lesson.algIds) expect(KNOWN_ALGS.has(id) || !!caseById(id)).toBe(true);
      if (lesson.drill) expect(drillById(lesson.drill)).toBeDefined();
      if (lesson.trainer) expect(TRAINER_SETS[lesson.trainer]).toBeDefined();
    }
  });
});
