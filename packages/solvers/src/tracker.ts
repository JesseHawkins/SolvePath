/**
 * Builds a plan one stage at a time. The tracker holds the real cube (in
 * the user's frame) and the moves so far. Solvers look at the cube as seen
 * (centers home, so "U" is whatever is on top right now), choose moves,
 * and push them; the tracker does them to the real cube. Algorithms with
 * whole-cube turns, wide turns, or slices just work, because the view is
 * worked out again after every stage.
 */
import {
  applyMoves,
  asSeen,
  cubieFromStickers,
  parseAlg,
  type CubeState,
  type CubieState,
  type Move,
} from "@solvepath/cube-core";
import type { SolveStage } from "./plan";

export class Tracker {
  readonly stages: SolveStage[] = [];
  constructor(public state: CubeState) {}

  /** The cube as seen in the current hold. */
  seen(): CubeState {
    return asSeen(this.state);
  }
  pieces(): CubieState {
    return cubieFromStickers(this.seen());
  }

  push(stage: Omit<SolveStage, "moves"> & { moves: readonly Move[] | string }): void {
    const moves = mergeTurns(typeof stage.moves === "string" ? parseAlg(stage.moves) : stage.moves);
    this.state = applyMoves(this.state, moves);
    this.stages.push({ ...stage, moves });
  }
}

/** The cube as seen after doing `moves` to `state`, as pieces. */
export function piecesAfter(state: CubeState, moves: readonly Move[]): CubieState {
  return cubieFromStickers(asSeen(applyMoves(state, moves)));
}

export const ROTATIONS_Y: readonly Move[][] = [
  [],
  [{ family: "y", amount: 1 }],
  [{ family: "y", amount: 2 }],
  [{ family: "y", amount: 3 }],
];
export const U_TURNS: readonly Move[][] = [
  [],
  [{ family: "U", amount: 1 }],
  [{ family: "U", amount: 2 }],
  [{ family: "U", amount: 3 }],
];

/** Joins turns of the same layer that sit next to each other (U then U' is nothing; U then U is U2). */
export function mergeTurns(moves: readonly Move[]): Move[] {
  const out: Move[] = [];
  for (const m of moves) {
    const last = out.at(-1);
    if (last && last.family === m.family) {
      const amount = (last.amount + m.amount) % 4;
      out.pop();
      if (amount !== 0) out.push({ family: m.family, amount: amount as 1 | 2 | 3 });
    } else {
      out.push(m);
    }
  }
  return out;
}
