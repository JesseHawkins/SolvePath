import type { TimedSolve } from "@solvepath/timer";
import type { SolveRecord } from "./data";

/** Saved solves as the stats need them. */
export function asTimed(solves: readonly SolveRecord[]): TimedSolve[] {
  return solves.map((s) => ({ timeMs: s.time_ms, penalty: s.penalty }));
}
