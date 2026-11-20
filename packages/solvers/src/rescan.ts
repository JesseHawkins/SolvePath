/**
 * Rescan (spec 5.3, PLAN.md 6.8): the real cube, scanned or typed in partway through a
 * solve, compared with where the plan expects it.
 *
 * - The same as the current step: on track.
 * - The same as another step: the user went ahead or fell behind, so jump there.
 * - A few turns (up to 3) away from a step: a small mistake. We give the turns that fix
 *   it, in the hold that step expects, and say when the last turn just went the wrong way.
 * - Anything else: make a new plan from the real cube (the app does that).
 *
 * Cubes are compared however they're held: a scan's hold isn't the plan's hold.
 */
import {
  applyMoves,
  FACES,
  invertMoves,
  normalizeOrientation,
  solvedState,
  statesEqual,
  type CubeState,
  type Move,
} from "@solvepath/cube-core";

export type RescanResult =
  | { kind: "on-track"; cursor: number }
  /** The real cube is at another step: `cursor` is where to go (ahead if larger). */
  | { kind: "moved"; cursor: number; from: number }
  | {
      kind: "mistake";
      /** The step the cube is a few turns away from. */
      cursor: number;
      /** Turns that bring the real cube back to that step, in the hold the step expects. */
      fix: Move[];
      /** Set when the cube is exactly the last turn done the wrong way round. */
      wrongWay: Move | null;
    }
  | { kind: "different" };

/** Mistakes up to this many turns are found (spec 5.3: "search up to 3 moves"). */
export const MISTAKE_DEPTH = 3;

const FACE_TURNS: Move[] = FACES.flatMap((family) =>
  ([1, 2, 3] as const).map((amount) => ({ family, amount })),
);

/** A cube's key, the same however it's held. */
function key(state: CubeState): string {
  return normalizeOrientation(state).state.join(",");
}

/** Every cube up to `depth` face turns from `state` (no two turns of one face in a row). */
function nearby(state: CubeState, depth: number): { state: CubeState; moves: Move[] }[] {
  const out = [{ state, moves: [] as Move[] }];
  let layer = out.slice();
  for (let d = 0; d < depth; d++) {
    const next: typeof out = [];
    for (const { state: s, moves } of layer) {
      const last = moves.at(-1);
      for (const m of FACE_TURNS) {
        if (last && last.family === m.family) continue;
        next.push({ state: applyMoves(s, [m]), moves: [...moves, m] });
      }
    }
    out.push(...next);
    layer = next;
  }
  return out;
}

/** The face turn that does `move` on a cube turned by `rotation` first, then turned back. */
function turnedBy(rotation: readonly Move[], move: Move): Move {
  const target = applyMoves(solvedState(), [...rotation, move, ...invertMoves(rotation)]);
  const found = FACE_TURNS.find((m) => statesEqual(applyMoves(solvedState(), [m]), target));
  if (!found) throw new Error("A face turn turned with the cube isn't a face turn. This is a bug.");
  return found;
}

/**
 * Compares the real cube with the plan: `start` is the cube the plan starts from,
 * `steps` its moves in order, and `cursor` how many are done.
 */
export function compareRescan(
  start: CubeState,
  steps: readonly Move[],
  cursor: number,
  real: CubeState,
): RescanResult {
  const expected: CubeState[] = [start];
  for (const m of steps) expected.push(applyMoves(expected.at(-1)!, [m]));
  const keys = expected.map(key);
  const realKey = key(real);
  const distance = (k: number) => Math.abs(k - cursor);

  if (keys[cursor] === realKey) return { kind: "on-track", cursor };
  const matches = keys.flatMap((k, i) => (k === realKey ? [i] : []));
  if (matches.length > 0) {
    const to = matches.reduce((a, b) => (distance(b) < distance(a) ? b : a));
    return { kind: "moved", cursor: to, from: cursor };
  }

  // A small mistake: some step is a few turns from the real cube. Fewest turns first,
  // then the step nearest the user's (preferring the step they're on, then later ones).
  const byKey = new Map<string, number[]>();
  keys.forEach((k, i) => byKey.set(k, [...(byKey.get(k) ?? []), i]));
  const realHeld = normalizeOrientation(real).state;
  let best: { cursor: number; moves: Move[] } | null = null;
  for (const near of nearby(realHeld, MISTAKE_DEPTH)) {
    if (best && near.moves.length > best.moves.length) break;
    const at = byKey.get(near.state.join(","));
    if (!at) continue;
    for (const k of at) {
      const better =
        !best ||
        near.moves.length < best.moves.length ||
        distance(k) < distance(best.cursor) ||
        (distance(k) === distance(best.cursor) && k > best.cursor);
      if (better) best = { cursor: k, moves: near.moves };
    }
  }
  if (!best) return { kind: "different" };

  // The turns were found on the cube held the usual way; give them in the step's hold.
  const rotation = normalizeOrientation(expected[best.cursor]!).rotation;
  const fix = best.moves.map((m) => turnedBy(rotation, m));
  const held = applyMoves(real, [...normalizeOrientation(real).rotation, ...invertMoves(rotation)]);
  if (!statesEqual(applyMoves(held, fix), expected[best.cursor]!)) {
    throw new Error("The fix doesn't reach the step. This is a bug.");
  }

  // The last turn done the wrong way: the step before is a quarter turn of a face, and
  // the fix is a half turn of that face.
  const last = steps[best.cursor - 1];
  const wrongWay =
    last &&
    last.amount !== 2 &&
    fix.length === 1 &&
    fix[0]!.family === last.family &&
    fix[0]!.amount === 2
      ? last
      : null;
  return { kind: "mistake", cursor: best.cursor, fix, wrongWay };
}

/** The real cube held the way step `cursor` expects (for showing it, and fixing it). */
export function heldLike(real: CubeState, expectedAtStep: CubeState): CubeState {
  return applyMoves(real, [
    ...normalizeOrientation(real).rotation,
    ...invertMoves(normalizeOrientation(expectedAtStep).rotation),
  ]);
}
