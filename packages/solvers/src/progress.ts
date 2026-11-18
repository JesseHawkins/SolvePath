/**
 * Stage detection (PLAN.md 6.4): how far along a cube is, whichever way
 * it's held. Used by the solver tests at every stage boundary, and by the
 * app to show progress.
 */
import {
  applyMoves,
  asSeen,
  cubieFromStickers,
  OPPOSITE_FACE,
  type CubeState,
  type Face,
} from "@solvepath/cube-core";
import { holdWithUp } from "./hold";
import { allDone, crossDone, f2lDone, slotDone, topOriented } from "./pieces";

export interface Progress {
  cross: boolean;
  /** How many first-two-layer pairs are done (0 to 4), counted only once the cross is done. */
  pairs: number;
  f2l: boolean;
  /** The last layer shows one color on top. */
  oll: boolean;
  solved: boolean;
}

/** Progress for CFOP-style solving with the cross on `crossFace`. */
export function progressOf(state: CubeState, crossFace: Face): Progress {
  const held = asSeen(applyMoves(state, holdWithUp(state, OPPOSITE_FACE[crossFace])));
  const c = cubieFromStickers(held);
  const cross = crossDone(c);
  const pairs = cross ? [0, 1, 2, 3].filter((k) => slotDone(c, k)).length : 0;
  const f2l = f2lDone(c);
  return { cross, pairs, f2l, oll: f2l && topOriented(c), solved: allDone(c) };
}
