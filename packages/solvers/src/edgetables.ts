/**
 * Exact move counts for placing a few edges (PLAN.md 6.4: the cross). For a
 * set of edge pieces, a breadth-first search from solved fills a table with
 * the fewest face turns that put all of them home and turned right. With
 * the table, the best moves are found by always taking a turn that lowers
 * the count by one. Four edges is 24^4 = 331,776 entries (190,080 used),
 * built in well under a second.
 */
import {
  cubieFromStickers,
  FACE_MOVES,
  movePermutation,
  type CubieState,
  type Move,
} from "@solvepath/cube-core";

/** Where one edge goes under each face turn: next[code * 18 + move], code = spot * 2 + flip. */
const NEXT = (() => {
  const table = new Uint8Array(24 * 18);
  FACE_MOVES.forEach((move, m) => {
    const c = cubieFromStickers(movePermutation(move));
    // After the move, spot i holds what was at spot c.ep[i], flipped by c.eo[i].
    for (let i = 0; i < 12; i++) {
      const from = c.ep[i]!;
      for (let flip = 0; flip < 2; flip++) {
        table[(from * 2 + flip) * 18 + m] = i * 2 + ((flip + c.eo[i]!) % 2);
      }
    }
  });
  return table;
})();

const UNKNOWN = 255;
const cache = new Map<string, Uint8Array>();

function encode(codes: readonly number[]): number {
  let index = 0;
  for (let i = codes.length - 1; i >= 0; i--) index = index * 24 + codes[i]!;
  return index;
}

/** The table for these edge pieces (built once, then kept). */
export function edgeTable(pieces: readonly number[]): Uint8Array {
  const key = pieces.join(",");
  const found = cache.get(key);
  if (found) return found;
  const n = pieces.length;
  const size = 24 ** n;
  const dist = new Uint8Array(size).fill(UNKNOWN);
  let frontier = [encode(pieces.map((p) => p * 2))];
  dist[frontier[0]!] = 0;
  const codes = new Array<number>(n);
  for (let depth = 0; frontier.length > 0; depth++) {
    const next: number[] = [];
    for (const index of frontier) {
      let rest = index;
      for (let i = 0; i < n; i++) {
        codes[i] = rest % 24;
        rest = Math.floor(rest / 24);
      }
      for (let m = 0; m < 18; m++) {
        let moved = 0;
        for (let i = n - 1; i >= 0; i--) moved = moved * 24 + NEXT[codes[i]! * 18 + m]!;
        if (dist[moved] === UNKNOWN) {
          dist[moved] = depth + 1;
          next.push(moved);
        }
      }
    }
    frontier = next;
  }
  cache.set(key, dist);
  return dist;
}

function codesOf(c: CubieState, pieces: readonly number[]): number[] {
  return pieces.map((p) => {
    const spot = c.ep.indexOf(p);
    return spot * 2 + c.eo[spot]!;
  });
}

/** Fewest face turns to put these edges home and turned right. */
export function edgeDistance(c: CubieState, pieces: readonly number[]): number {
  return edgeTable(pieces)[encode(codesOf(c, pieces))]!;
}

/** A shortest list of face turns that puts these edges home and turned right. */
export function placeEdges(c: CubieState, pieces: readonly number[]): Move[] {
  const table = edgeTable(pieces);
  let codes = codesOf(c, pieces);
  const moves: Move[] = [];
  let d = table[encode(codes)]!;
  while (d > 0) {
    let stepped = false;
    for (let m = 0; m < 18; m++) {
      const moved = codes.map((code) => NEXT[code * 18 + m]!);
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
