/** Cube states for case pictures and the algorithm pages. */
import { caseById, caseOf, F2L, OLL, PLL, TWO_LOOK, type CaseEntry } from "@solvepath/algs";
import type { CubeProfile, CubeState } from "@solvepath/cube-core";
import { LESSONS, type Lesson } from "@solvepath/learning";

/**
 * The case an algorithm solves, as seen when you start it (the algorithms package checks
 * this against each source's picture). Its top is the U side: draw it with `turnedOver`
 * colors so the top shows yellow and the cross is white, the way you hold it.
 */
export function pictureState(alg: string): CubeState {
  return caseOf(alg);
}

/** The same cube's colors, turned over (z2): top and bottom swap, and left and right. */
export function turnedOver(profile: CubeProfile): CubeProfile {
  const s = profile.scheme;
  return { ...profile, scheme: { ...s, U: s.D, D: s.U, L: s.R, R: s.L } };
}

/** The case sets on the algorithm pages, in the order they're learned. */
export const CASE_SETS = ["ocll", "epll", "pll", "oll", "f2l"] as const;
export type CaseSetId = (typeof CASE_SETS)[number];

export function casesIn(set: CaseSetId): CaseEntry[] {
  if (set === "ocll") return TWO_LOOK.cornerOrientation.map((c) => caseById(c.oll)!);
  if (set === "epll") return TWO_LOOK.edgePermutation.map((c) => caseById(c.pll)!);
  return [...{ oll: OLL, pll: PLL, f2l: F2L }[set]];
}

/** Lessons that teach this case (as an algorithm, or through their trainer). */
export function lessonsFor(entry: CaseEntry): Lesson[] {
  const inOcll = TWO_LOOK.cornerOrientation.some((c) => c.oll === entry.id);
  const inEpll = TWO_LOOK.edgePermutation.some((c) => c.pll === entry.id);
  return LESSONS.filter(
    (l) =>
      (l.trainer === "ocll" && inOcll) ||
      (l.trainer === "epll" && inEpll) ||
      (entry.set !== "f2l" && l.trainer === entry.set) ||
      (entry.set === "f2l" && l.stages.includes("f2l")),
  );
}
