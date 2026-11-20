/**
 * Setup moves for a cube (PLAN.md 8.1 step 4): a short two-phase solution of the cube,
 * reversed, so doing it on a solved cube (white on top, green in front) makes the cube.
 * It doesn't look like the algorithm that solves it, so it doesn't give the answer away.
 */
import {
  applyMoves,
  invertMoves,
  normalizeOrientation,
  solvedState,
  statesEqual,
  type CubeState,
  type Move,
} from "@solvepath/cube-core";
import { shortestSolution } from "@solvepath/solvers";

export function setupMoves(state: CubeState, timeMs = 0): Move[] {
  // Turn the whole cube back to white on top, green in front. (Not asSeen: that names
  // colors by where the centers are, so a cube held upside down would swap colors.)
  const held = heldUsual(state);
  const setup = invertMoves(shortestSolution(held, { timeMs }));
  // Never trust it blindly: the setup must make exactly this cube.
  if (!statesEqual(applyMoves(solvedState(), setup), held)) {
    throw new Error("The setup moves don't make the cube. This is a bug.");
  }
  return setup;
}

/** The same cube, turned so white is on top and green in front (colors kept). */
export function heldUsual(state: CubeState): CubeState {
  return normalizeOrientation(state).state;
}
