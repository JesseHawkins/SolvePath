import { easyScramble } from "@solvepath/algs";
import { describe, expect, it } from "vitest";
import { LESSONS } from "./courses";
import { isRight, makeQuestion } from "./quiz";
import { seeded } from "./random";

describe('"Next move?" questions', () => {
  for (const lesson of LESSONS.filter((l) => l.method !== null)) {
    it(`${lesson.id}: four different moves, the method's own next move among them`, () => {
      const random = seeded(lesson.id.length * 31);
      let made = 0;
      for (let tries = 0; made < 5 && tries < 40; tries++) {
        const q = makeQuestion(lesson.method!, lesson.stages, easyScramble(25, random), random);
        if (!q) continue;
        made++;
        expect(lesson.stages).toContain(q.stage);
        expect(q.choices).toHaveLength(4);
        expect(q.choices.filter((m) => isRight(q, m))).toHaveLength(1);
        expect("xyz").not.toContain(q.answer.family);
      }
      expect(made).toBe(5);
    });
  }
});
