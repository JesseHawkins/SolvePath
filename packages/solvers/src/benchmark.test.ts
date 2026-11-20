import { describe, expect, it } from "vitest";
import { runBenchmark, seededCubes, warmUp } from "./benchmark";

describe("benchmark", () => {
  it("gives the same cubes for the same seed", () => {
    expect(seededCubes(3, 1)).toEqual(seededCubes(3, 1));
    expect(seededCubes(1, 1)).not.toEqual(seededCubes(1, 2));
  });

  it("warms up, then times every method", () => {
    const warm = warmUp();
    expect(warm.crossMs).toBeGreaterThanOrEqual(0);
    const result = runBenchmark({ count: 5, shortestTimes: [20], shortestCount: 2 });
    expect(result.methods.map((m) => m.method)).toEqual([
      "beginner",
      "cfop2",
      "cfop",
      "roux",
      "zz",
    ]);
    for (const m of result.methods) {
      expect(m.solves).toBe(5);
      expect(m.averageMoves).toBeGreaterThan(20);
      expect(m.slowestMs).toBeGreaterThanOrEqual(m.averageMs);
    }
    expect(result.shortest[0]!.averageMoves).toBeLessThanOrEqual(21);
  });
});
