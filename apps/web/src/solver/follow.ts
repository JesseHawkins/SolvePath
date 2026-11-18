/**
 * Following a plan one move at a time. The plan's stages are laid out as
 * one long list of steps, and a cursor says how many have been done.
 */
import { applyMoves, type CubeState, type Move } from "@solvepath/cube-core";
import type { SolvePlan } from "@solvepath/solvers";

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
