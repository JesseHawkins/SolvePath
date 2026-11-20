import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../data/db";
import {
  addQuizResult,
  addTrainerResult,
  coachInput,
  finishLesson,
  lessonStatuses,
  srsCards,
  startLesson,
} from "./data";

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe("learning records", () => {
  it("starts and finishes lessons, and starting again never undoes done", async () => {
    await startLesson("beginner.cross");
    expect(await lessonStatuses()).toEqual({ "beginner.cross": "started" });
    await finishLesson("beginner.cross");
    await startLesson("beginner.cross");
    expect(await lessonStatuses()).toEqual({ "beginner.cross": "done" });
  });

  it("moves a case up a Leitner box when right, and back to box 1 when wrong", async () => {
    await addTrainerResult("pll.t", "recognize", 1500, true, true);
    await addTrainerResult("pll.t", "recognize", 1500, true, true);
    expect((await srsCards()).get("pll.t")?.box).toBe(2);
    await addTrainerResult("pll.t", "recognize", 1500, false, false);
    expect((await srsCards()).get("pll.t")?.box).toBe(1);
    expect(await db.trainer_results.count()).toBe(3);
  });

  it("gathers the Coach's numbers", async () => {
    await finishLesson("notation.turns");
    await addQuizResult("beginner.cross", false);
    await addQuizResult("beginner.cross", true);
    await addTrainerResult("pll.t", "execute", 4000, true, false);
    const input = await coachInput();
    expect(input.lessons).toEqual({ "notation.turns": "done" });
    expect(input.quiz).toEqual([
      { lesson: "beginner.cross", correct: false },
      { lesson: "beginner.cross", correct: true },
    ]);
    expect(input.trainer).toEqual([{ caseId: "pll.t", correct: true }]);
    expect(input.solveCount).toBe(0);
    expect(input.beginnerAo12).toBeNull();
    expect(input.cards.get("pll.t")?.box).toBe(1);
  });
});
