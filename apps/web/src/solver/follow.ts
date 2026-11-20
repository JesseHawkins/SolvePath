/**
 * Following a plan one move at a time. The plan's stages are laid out as
 * one long list of steps, and a cursor says how many have been done.
 */
import { applyMoves, orientationOf, type CubeState, type Move } from "@solvepath/cube-core";
import { makePlan, type SolvePlan, type SolveStage } from "@solvepath/solvers";

export interface Step {
  move: Move;
  /** Which stage it belongs to. */
  stage: number;
}

export function stepsOf(plan: SolvePlan): Step[] {
  return plan.stages.flatMap((s, stage) => s.moves.map((move) => ({ move, stage })));
}

/** Where each stage's first step is in the list. */
export function stageStarts(plan: SolvePlan): number[] {
  const starts: number[] = [];
  let at = 0;
  for (const s of plan.stages) {
    starts.push(at);
    at += s.moves.length;
  }
  return starts;
}

/** Which stage the cursor is in (the one whose next move is at `cursor`; the last when done). */
export function stageAt(plan: SolvePlan, cursor: number): number {
  const starts = stageStarts(plan);
  let stage = 0;
  starts.forEach((start, i) => {
    const length = plan.stages[i]!.moves.length;
    if (cursor >= start && (cursor < start + length || length === 0)) stage = i;
  });
  if (cursor >= stepsOf(plan).length) stage = plan.stages.length - 1;
  return stage;
}

/** The cube after the first `cursor` steps. */
export function stateAfter(start: CubeState, plan: SolvePlan, cursor: number): CubeState {
  return applyMoves(
    start,
    stepsOf(plan)
      .slice(0, cursor)
      .map((s) => s.move),
  );
}

export const isRotation = (m: Move) => m.family === "x" || m.family === "y" || m.family === "z";

/**
 * The rest of a plan from step `cursor` on, as a plan of its own (for after a rescan):
 * a "hold" stage for the new start, then `first` (a fix, say), then what's left.
 */
export function planFrom(
  plan: SolvePlan,
  cursor: number,
  start: CubeState,
  first: SolveStage | null,
): SolvePlan {
  const starts = stageStarts(plan);
  // Whole-cube turns left in the old "how to hold it" stage go on the front of the
  // next stage, so nothing is skipped.
  let carried: Move[] = [];
  const rest = plan.stages.flatMap((s, i) => {
    const begin = starts[i]!;
    const left = s.moves.slice(Math.max(0, cursor - begin));
    if (s.kind === "hold") {
      carried = left;
      return [];
    }
    if (left.length === 0 && carried.length === 0) return [];
    const moves = [...carried, ...left];
    carried = [];
    return [{ ...s, moves }];
  });
  const hold: SolveStage = { kind: "hold", moves: [], algIds: [] };
  return makePlan(plan.method, plan.goal, orientationOf(start), [
    hold,
    ...(first ? [first] : []),
    ...rest,
  ]);
}
