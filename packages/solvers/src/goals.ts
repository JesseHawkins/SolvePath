/**
 * Getting from one state to another (PLAN.md 3.4, 6.7). To turn S into a
 * target T, solve the relative state Q = T⁻¹ · S: if Q · X is solved, then
 * S · X = T. Both states are as seen (centers home), so the moves are
 * face turns in the user's hold.
 */
import {
  applyMoves,
  compose,
  invert,
  invertMoves,
  normalizeOrientation,
  solvedState,
  statesEqual,
  type CubeState,
  type Move,
} from "@solvepath/cube-core";
import { shortestSolution, type ShortestOptions } from "./shortest";

export function shortestTo(state: CubeState, target: CubeState, options: ShortestOptions): Move[] {
  const moves = shortestSolution(compose(invert(target), state), options);
  if (!statesEqual(applyMoves(state, moves), target)) {
    throw new Error("The moves to the target don't reach it. This is a bug.");
  }
  return moves;
}

/**
 * Moves that make the real cube `state` from a solved cube held the usual
 * way (U center on top, F center in front). This is the cube turned as a
 * whole to that hold, real colors and all. (Not asSeen: asSeen renames
 * stickers by the current hold, which is right for solving but would show
 * the wrong colors.) The moves are face turns, checked before they're given.
 */
export function setupFor(state: CubeState, options: ShortestOptions): Move[] {
  const target = normalizeOrientation(state).state;
  const moves = invertMoves(shortestSolution(target, options));
  if (!statesEqual(applyMoves(solvedState(), moves), target)) {
    throw new Error("The setup moves don't make the cube. This is a bug.");
  }
  return moves;
}
