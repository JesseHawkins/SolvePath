import { describe, expect, it } from "vitest";
import { BOX_WAIT_MS, dueCount, knownCount, nextCase, review, type SrsCard } from "./leitner";

const DAY = 86_400_000;

describe("Leitner boxes", () => {
  it("right and fast moves up a box; wrong or slow goes back to box 1", () => {
    let card = review(undefined, "pll.t", { correct: true, fast: true }, 0);
    expect(card.box).toBe(1);
    expect(card.dueAt).toBe(0);
    card = review(card, "pll.t", { correct: true, fast: true }, 10);
    expect(card).toEqual({ caseId: "pll.t", box: 2, dueAt: 10 + DAY, updatedAt: 10 });
    for (let i = 0; i < 10; i++) card = review(card, "pll.t", { correct: true, fast: true }, 0);
    expect(card.box).toBe(5);
    expect(card.dueAt).toBe(BOX_WAIT_MS[4]);
    expect(review(card, "pll.t", { correct: true, fast: false }, 0).box).toBe(1);
    expect(review(card, "pll.t", { correct: false, fast: true }, 0).box).toBe(1);
  });

  it("picks due cases (lowest box first), then new ones, never the same twice running", () => {
    const cards = new Map<string, SrsCard>([
      ["a", { caseId: "a", box: 3, dueAt: 0, updatedAt: 0 }],
      ["b", { caseId: "b", box: 1, dueAt: 0, updatedAt: 0 }],
      ["c", { caseId: "c", box: 2, dueAt: 5 * DAY, updatedAt: 0 }],
    ]);
    const ids = ["a", "b", "c", "d"];
    expect(nextCase(ids, cards, DAY, null)).toBe("b");
    expect(nextCase(ids, cards, DAY, "b")).toBe("a");
    expect(nextCase(["c", "d"], cards, DAY, null)).toBe("d");
    expect(nextCase(["c"], cards, DAY, "c")).toBe("c");
    expect(knownCount(ids, cards)).toBe(1);
    expect(dueCount(ids, cards, DAY)).toBe(2);
  });
});
