/**
 * Exact move counts for placing a few edges (PLAN.md 6.4: the cross). For a
 * set of edge pieces, a table holds the fewest face turns that put all of
 * them home and turned right (built by the block search's `buildTable`).
 * With the table, the best moves are found by always taking a turn that
 * lowers the count by one. Four edges is 24^4 = 331,776 entries (190,080
 * used), built in well under a second.
 */
import { FACE_MOVES, type CubieState, type Move } from "@solvepath/cube-core";
import { buildTable, codesOf, edge, encode, MoveSet } from "./blocks";

const FACE_TURNS = new MoveSet(FACE_MOVES);
const cache = new Map<string, Uint8Array>();

/** The table for these edge pieces (built once, then kept). */
export function edgeTable(pieces: readonly number[]): Uint8Array {
  const key = pieces.join(",");
  let table = cache.get(key);
  if (!table) cache.set(key, (table = buildTable(FACE_TURNS, pieces.map(edge))));
  return table;
}

/** Fewest face turns to put these edges home and turned right. */
export function edgeDistance(c: CubieState, pieces: readonly number[]): number {
  return edgeTable(pieces)[encode(codesOf(c, pieces.map(edge)))]!;
}

/** A shortest list of face turns that puts these edges home and turned right. */
export function placeEdges(c: CubieState, pieces: readonly number[]): Move[] {
  const table = edgeTable(pieces);
  let codes = codesOf(c, pieces.map(edge));
  const moves: Move[] = [];
  let d = table[encode(codes)]!;
  while (d > 0) {
    let stepped = false;
    for (let m = 0; m < FACE_MOVES.length; m++) {
      const moved = codes.map((code) => FACE_TURNS.next("edge", code, m));
      if (table[encode(moved)] === d - 1) {
        moves.push(FACE_MOVES[m]!);
        codes = moved;
        d--;
        stepped = true;
        break;
      }
    }
    if (!stepped) throw new Error("The edge table has a gap. This is a bug.");
  }
  return moves;
}
