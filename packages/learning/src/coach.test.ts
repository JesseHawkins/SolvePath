import { describe, expect, it } from "vitest";
import { allSuggestions, coach, COACH_RULES, type CoachInput } from "./coach";
import { LESSONS } from "./courses";
import type { SrsCard } from "./leitner";
import { TRAINER_SETS } from "./trainers";

const DAY = 86_400_000;
const BASE: CoachInput = {
  now: 100 * DAY,
  lessons: {},
  quiz: [],
  phased: [],
  cards: new Map(),
  trainer: [],
  solveCount: 0,
  beginnerAo12: null,
  lastBestAt: null,
  patternsMade: 0,
  recentlyShown: [],
};
const allDone = Object.fromEntries(LESSONS.map((l) => [l.id, "done" as const]));

describe("the Coach", () => {
  it("has a check for every rule, and says nothing silly for a new player", () => {
    expect(COACH_RULES.length).toBeGreaterThan(10);
    const top = coach(BASE);
    expect(top[0]!.rule).toBe("start.notation");
  });

  it("finds a heavy F2L from split times, with the numbers", () => {
    const phased = Array.from({ length: 12 }, () => ({
      splits: [5000, 30_000, 8000, 7000],
      timeMs: 50_000,
    }));
    const found = allSuggestions({ ...BASE, lessons: allDone, phased }).find(
      (s) => s.rule === "phase.f2l-heavy",
    );
    expect(found?.numbers).toEqual({ seconds: 30, percent: 60, solves: 12 });
    expect(found?.action).toEqual({ drill: "drill.cfop.f2l" });
  });

  it("shows at most one per kind and at most three", () => {
    const phased = Array.from({ length: 12 }, () => ({
      splits: [12_000, 30_000, 9000, 9000],
      timeMs: 60_000,
    }));
    const top = coach({
      ...BASE,
      lessons: { "beginner.cross": "started" },
      phased,
      solveCount: 20,
    });
    expect(top.length).toBeLessThanOrEqual(3);
    expect(new Set(top.map((s) => s.category)).size).toBe(top.length);
  });

  it("suggests reviewing when cases are due, and weak cases from the trainer", () => {
    const cards = new Map<string, SrsCard>(
      TRAINER_SETS.pll
        .slice(0, 6)
        .map((id) => [id, { caseId: id, box: 1, dueAt: 0, updatedAt: 0 }]),
    );
    const trainer = Array.from({ length: 4 }, (_, i) => ({ caseId: "pll.y", correct: i === 0 }));
    const all = allSuggestions({ ...BASE, lessons: allDone, cards, trainer });
    expect(all.find((s) => s.rule === "srs.due")?.numbers).toEqual({ due: 6 });
    expect(all.find((s) => s.rule === "trainer.weak-cases")?.numbers.case).toBe("pll.y");
  });

  it("rules shown lately step back so others get a turn", () => {
    const input = { ...BASE, lessons: allDone, solveCount: 150, lastBestAt: 0, patternsMade: 0 };
    const before = allSuggestions(input).find((s) => s.rule === "variety.plateau")!.score;
    const after = allSuggestions({ ...input, recentlyShown: ["variety.plateau"] }).find(
      (s) => s.rule === "variety.plateau",
    )!.score;
    expect(after).toBeLessThan(before);
  });

  it("is ready for 2-Look CFOP after Beginner with a fast enough average", () => {
    const beginner = Object.fromEntries(
      LESSONS.filter((l) => l.course !== "cfop2" && l.course !== "cfop").map((l) => [
        l.id,
        "done" as const,
      ]),
    );
    const all = allSuggestions({ ...BASE, lessons: beginner, beginnerAo12: 108_000 });
    expect(all.find((s) => s.rule === "path.to-cfop2")?.numbers).toEqual({ ao12: 108 });
  });
});
