/** Choosing how to hold the cube for a method. */
import {
  applyMoves,
  ORIENTATIONS,
  orientationOf,
  type CubeState,
  type Face,
  type Move,
} from "@solvepath/cube-core";

/**
 * The shortest whole-cube turn that puts `face`'s center on top (`face` is
 * a face of the solved cube, like "U" for the face whose color is white in
 * the usual scheme). The list of holds is shortest first.
 */
export function holdWithUp(state: CubeState, face: Face): Move[] {
  const entry = ORIENTATIONS.find((o) => orientationOf(applyMoves(state, o.rotation)).up === face);
  if (!entry) throw new Error(`No hold puts ${face} on top. This is a bug.`);
  return entry.rotation;
}
