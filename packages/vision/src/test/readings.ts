/**
 * Made-up camera readings for tests: a cube's stickers as the camera would read them,
 * with a little noise. Every cube comes from moves (test-only helpers, not in the app).
 */
import {
  applyMoves,
  CORNER_STICKERS,
  DEFAULT_PROFILE,
  FACES,
  facelets,
  ORIENTATIONS,
  solvedState,
  type CubeState,
  type Face,
} from "@solvepath/cube-core";
import { hexToOklab, type Lab } from "../color";
import type { CornerReading } from "../twocorner";

/** The usual colors as Lab. */
export const COLOR = Object.fromEntries(
  FACES.map((f) => [f, hexToOklab(DEFAULT_PROFILE.displayColors[DEFAULT_PROFILE.scheme[f]])]),
) as Record<Face, Lab>;

/** Adds a little noise to colors (the same noise for the same seed). */
export function noisy(seed: number) {
  let s = seed;
  const next = () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return (s / 2 ** 31 - 0.5) * 0.02;
  };
  return (c: Lab): Lab => [c[0] + next(), c[1] + next(), c[2] + next()];
}

/** The ways the cube can be turned so the opposite corner faces the camera. */
export const TURNS = ORIENTATIONS.filter((o) => {
  const moved = applyMoves(solvedState(), o.rotation);
  return CORNER_STICKERS[6]!.includes(moved[CORNER_STICKERS[0]![0]!]!);
}).map((o) => o.rotation);

/**
 * A corner picture read as if the camera had flipped it: the mirror image through the
 * corner. That swaps the right and front faces (each flipped left to right) and flips
 * the top across its diagonal through the corner.
 */
export function mirrorCorner(reading: readonly Lab[]): Lab[] {
  const row = [2, 1, 0, 5, 4, 3, 8, 7, 6];
  const top = [0, 3, 6, 1, 4, 7, 2, 5, 8];
  return [
    ...top.map((i) => reading[i]!),
    ...row.map((i) => reading[18 + i]!),
    ...row.map((i) => reading[9 + i]!),
  ];
}

/** The two corner pictures of a cube (the first corner, then the opposite one). */
export function cornerReadings(
  state: CubeState,
  colors: Record<Face, Lab>,
  seed: number,
): [CornerReading, CornerReading] {
  const noise = noisy(seed);
  const view = (s: CubeState) =>
    facelets(s)
      .slice(0, 27)
      .map((f) => noise(colors[f]));
  const read = (s: CubeState): CornerReading => {
    const normal = view(s);
    return { normal, flipped: mirrorCorner(normal) };
  };
  return [read(state), read(applyMoves(state, TURNS[1]!))];
}
