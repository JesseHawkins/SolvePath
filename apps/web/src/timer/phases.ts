/** The parts of a solve for split times (spec 5.8): 2 or 4 parts. */
export type PhaseId = "f2l" | "ll" | "cross" | "oll" | "pll";

export function phaseIds(phases: number): PhaseId[] {
  if (phases === 2) return ["f2l", "ll"];
  if (phases === 4) return ["cross", "f2l", "oll", "pll"];
  return [];
}
