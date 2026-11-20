/**
 * What a solver returns (PLAN.md 6.1): how to hold the cube, then stages of
 * moves. Every move is in the user's frame: do them in order, in the hold
 * the plan starts with, and the cube reaches the goal. Names and
 * explanations are UI text, so stages carry ids and the app looks up the
 * words.
 */
import type { Move, Orientation } from "@solvepath/cube-core";

export type MethodId = "shortest" | "beginner" | "cfop2" | "cfop" | "roux" | "zz";

/** "solved", or a pattern from the library. */
export type GoalId = "solved" | `pattern:${string}`;

export interface SolveStage {
  /** What kind of stage, like "cfop.f2l" (the app's text key). */
  kind: string;
  /** Which one, for stages that repeat (F2L pair 1 to 4, white corner 1 to 4). */
  number?: number;
  moves: Move[];
  /** Algorithms from packages/algs used in this stage, by id. */
  algIds: string[];
  /** The case this stage solves, like "oll.27", for stages that look one up. */
  caseId?: string;
}

export interface SolvePlan {
  method: MethodId;
  goal: GoalId;
  /** The hold the moves start from (by center: which face's center is up and in front). */
  hold: Orientation;
  stages: SolveStage[];
  totalMoves: number;
}

/** Counts moves the way cubers do: whole-cube rotations don't count. */
export function moveCount(moves: readonly Move[]): number {
  return moves.filter((m) => m.family !== "x" && m.family !== "y" && m.family !== "z").length;
}

export function makePlan(
  method: MethodId,
  goal: GoalId,
  hold: Orientation,
  stages: SolveStage[],
): SolvePlan {
  // Empty stages are dropped, except the first "how to hold it" stage.
  const kept = stages.filter((s) => s.moves.length > 0 || s.kind === "hold");
  return {
    method,
    goal,
    hold,
    stages: kept,
    totalMoves: kept.reduce((n, s) => n + moveCount(s.moves), 0),
  };
}
