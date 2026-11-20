import { describe, expect, it } from "vitest";
import { cleanScramble, isCsTimerExport, readCsTimer } from "./cstimer";

// Shaped like a real csTimer export (see cstimer.ts for where the shape comes from).
const EXPORT = {
  session1: [
    [[0, 12_345], "R U R' U' F2 D", "nice one", 1_700_000_000],
    [[2000, 15_000], "U2 F' L", "", 1_700_000_100],
    [[-1, 20_000], "B D2", "", 1_700_000_200],
    // Four phases: whole time, then phase ends last-first.
    [[0, 10_000, 8_000, 5_000, 2_000], "R2 U", "", 1_700_000_300],
  ],
  session2: [[[0, 3_000], "R U", "", 1_700_000_400]],
  session3: JSON.stringify([[[0, 9_000], "F R", "", 1_700_000_500]]),
  properties: {
    sessionData: JSON.stringify({
      "1": { name: "Main", opt: {} },
      "2": { name: 2, opt: { scrType: "222so" } },
      "3": { name: "Three", opt: { scrType: "333" } },
    }),
  },
};

describe("csTimer import", () => {
  it("reads 3x3 sessions and their solves", () => {
    expect(isCsTimerExport(EXPORT)).toBe(true);
    const { sessions, skipped } = readCsTimer(EXPORT);
    expect(sessions.map((s) => s.number)).toEqual([1, 3]);
    // The 2x2 session is left out.
    expect(skipped).toBe(1);
    const [a, b, c, d] = sessions[0]!.solves;
    expect(a).toEqual({
      timeMs: 12_345,
      penalty: "ok",
      scramble: "R U R' U' F2 D",
      doneAt: 1_700_000_000_000,
      splits: [],
    });
    expect(b!.penalty).toBe("plus2");
    expect(b!.timeMs).toBe(15_000);
    expect(c!.penalty).toBe("dnf");
    expect(d!.splits).toEqual([2000, 3000, 3000, 2000]);
    expect(sessions[1]!.solves[0]!.timeMs).toBe(9_000);
  });

  it("drops comments and anything that isn't plain moves", () => {
    expect(cleanScramble("R U  R'\nU'")).toBe("R U R' U'");
    expect(cleanScramble("hello there")).toBe("");
    expect(cleanScramble(42)).toBe("");
  });

  it("skips broken solves and ignores files that aren't csTimer's", () => {
    const { sessions, skipped } = readCsTimer({
      session1: [[[0, -5], "R"], [["x"], "R"], "nope", [[7, 1000], "R"], [[0, 1000], "R", "", 1]],
    });
    expect(sessions[0]!.solves).toHaveLength(1);
    expect(skipped).toBe(4);
    expect(isCsTimerExport({ hello: 1 })).toBe(false);
    expect(readCsTimer([1, 2])).toEqual({ sessions: [], skipped: 0 });
  });
});
