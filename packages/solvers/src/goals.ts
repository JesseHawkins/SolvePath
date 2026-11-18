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
