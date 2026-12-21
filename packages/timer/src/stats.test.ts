import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Penalty } from "./machine";
import {
  averageOf,
  DNF,
  effectiveMs,
  meanOf,
  personalBests,
  rolling,
  sessionStats,
  trimCount,
  type TimedSolve,
} from "./stats";

const ok = (timeMs: number): TimedSolve => ({ timeMs, penalty: "ok" });
const dnf = (timeMs = 10_000): TimedSolve => ({ timeMs, penalty: "dnf" });

describe("trimming (PLAN.md C7: WCA for ao5, csTimer's 5% rounded up above)", () => {
  it("drops the right number from each end", () => {
    expect(trimCount(5)).toBe(1);
    expect(trimCount(12)).toBe(1);
    expect(trimCount(50)).toBe(3);
    expect(trimCount(100)).toBe(5);
    expect(trimCount(1000)).toBe(50);
  });
});

describe("averages", () => {
  it("ao5 drops best and worst", () => {
    expect(averageOf([10, 12, 11, 20, 9].map((s) => ok(s * 1000)))).toBe(11_000);
  });

  it("one DNF in an ao5 is dropped; two make it a DNF", () => {
    expect(averageOf([ok(10_000), ok(12_000), dnf(), ok(11_000), ok(9_000)])).toBe(11_000);
    expect(averageOf([ok(10_000), dnf(), dnf(), ok(11_000), ok(9_000)])).toBe(DNF);
  });

  it("+2 counts", () => {
    expect(effectiveMs({ timeMs: 10_000, penalty: "plus2" })).toBe(12_000);
  });

  it("mo3 is a plain mean; any DNF makes it a DNF", () => {
    expect(meanOf([ok(10_000), ok(11_000), ok(12_000)])).toBe(11_000);
    expect(meanOf([ok(10_000), dnf(), ok(12_000)])).toBe(DNF);
  });

  it("rolling averages wait for enough solves", () => {
    const solves = [10, 11, 12, 13, 14, 15].map((s) => ok(s * 1000));
    expect(rolling("ao5", solves)).toEqual([null, null, null, null, 12_000, 13_000]);
    expect(rolling("single", [ok(1000), dnf()])).toEqual([1000, DNF]);
  });

  it("session stats: count, mean of finished solves, deviation, bests", () => {
    const solves = [ok(10_000), ok(12_000), dnf(), ok(11_000), ok(9_000), ok(14_000)];
    const stats = sessionStats(solves);
    expect(stats.count).toBe(6);
    expect(stats.finished).toBe(5);
    expect(stats.mean).toBe(11_200);
    const single = stats.lines.find((l) => l.kind === "single")!;
    expect(single).toEqual({ kind: "single", current: 14_000, best: 9_000 });
    const ao5 = stats.lines.find((l) => l.kind === "ao5")!;
    expect(ao5.best).toBe(11_000);
    expect(ao5.current).toBeCloseTo((11_000 + 12_000 + 14_000) / 3);
    expect(stats.lines.find((l) => l.kind === "ao12")!.current).toBeNull();
  });

  it("personal bests are the solves that beat every earlier one", () => {
    expect(
      personalBests([ok(12_000), ok(13_000), ok(11_000), dnf(1), ok(11_000), ok(9000)]),
    ).toEqual([0, 2, 5]);
  });
});

const solve = fc.record({
  timeMs: fc.integer({ min: 1, max: 600_000 }),
  penalty: fc.constantFrom<Penalty>("ok", "ok", "ok", "plus2", "dnf"),
});

describe("average properties", () => {
  it("never counts the best or the worst (ao5 and up)", () => {
    fc.assert(
      fc.property(fc.array(solve, { minLength: 5, maxLength: 120 }), (solves) => {
        const avg = averageOf(solves)!;
        const times = solves.map(effectiveMs).sort((a, b) => a - b);
        const trim = trimCount(solves.length);
        if (avg === DNF) {
          // More DNFs than are dropped.
          expect(times.filter((t) => t === DNF).length).toBeGreaterThan(trim);
        } else {
          expect(avg).toBeGreaterThanOrEqual(times[trim]!);
          expect(avg).toBeLessThanOrEqual(times[solves.length - 1 - trim]!);
        }
      }),
    );
  });

  it("doesn't depend on the order of the solves", () => {
    fc.assert(
      fc.property(fc.array(solve, { minLength: 5, maxLength: 50 }), (solves) => {
        const reversed = [...solves].reverse();
        const a = averageOf(solves)!;
        const b = averageOf(reversed)!;
        if (a === DNF) expect(b).toBe(DNF);
        else expect(b).toBeCloseTo(a, 6);
      }),
    );
  });

  it("cuts each time to hundredths before averaging (WCA 9f1)", () => {
    const solves = Array.from({ length: 3 }, () => ({ timeMs: 12_349, penalty: "ok" as const }));
    expect(meanOf(solves)).toBe(12_340);
    expect(averageOf([...solves, ...solves.slice(1)])).toBe(12_340);
    expect(effectiveMs({ timeMs: 12_349, penalty: "plus2" })).toBe(14_340);
  });

  it("doesn't count a tie as a new best", () => {
    expect(
      personalBests([
        { timeMs: 12_349, penalty: "ok" },
        { timeMs: 12_341, penalty: "ok" },
        { timeMs: 12_339, penalty: "ok" },
      ]),
    ).toEqual([0, 2]);
  });
});
