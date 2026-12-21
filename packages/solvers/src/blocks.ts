/**
 * Block building for Roux and ZZ (PLAN.md 6.5, 6.6). A few pieces (corners and edges) must
 * go home using a given set of moves. Each piece is one of 24 codes (corner: spot * 3 +
 * twist; edge: spot * 2 + flip), so a group of n pieces is a number below 24^n.
 *
 * A table holds, for a group of pieces, the fewest moves (from the move set) that put
 * them all home, filled by a breadth-first search from solved. A search (IDA*) uses the
 * largest of a few tables as its guess; with a table for every piece it just walks down.
 *
 * Everything here works on pieces where they really are, so slice moves (M, r) are fine.
 */
import {
  cubieFromStickers,
  movePermutation,
  type CubieState,
  type Move,
  type MoveFamily,
} from "@solvepath/cube-core";

export interface Piece {
  kind: "corner" | "edge";
  /** The piece's home spot (Kociemba numbering). */
  id: number;
}

export const corner = (id: number): Piece => ({ kind: "corner", id });
export const edge = (id: number): Piece => ({ kind: "edge", id });

/** A set of moves, with where every corner and edge code goes under each. */
export class MoveSet {
  readonly cornerNext: Uint8Array;
  readonly edgeNext: Uint8Array;
  constructor(readonly moves: readonly Move[]) {
    const n = moves.length;
    this.cornerNext = new Uint8Array(24 * n);
    this.edgeNext = new Uint8Array(24 * n);
    moves.forEach((move, m) => {
      const c = cubieFromStickers(movePermutation(move));
      // After the move, spot i holds what was at spot c.cp[i] (c.ep[i]), turned by c.co[i] (c.eo[i]).
      for (let i = 0; i < 8; i++) {
        for (let t = 0; t < 3; t++) {
          this.cornerNext[(c.cp[i]! * 3 + t) * n + m] = i * 3 + ((t + c.co[i]!) % 3);
        }
      }
      for (let i = 0; i < 12; i++) {
        for (let f = 0; f < 2; f++) {
          this.edgeNext[(c.ep[i]! * 2 + f) * n + m] = i * 2 + ((f + c.eo[i]!) % 2);
        }
      }
    });
  }
  next(kind: Piece["kind"], code: number, m: number): number {
    return (kind === "corner" ? this.cornerNext : this.edgeNext)[code * this.moves.length + m]!;
  }
}

const UNKNOWN = 255;

/** A group of codes as one number (its place in a table). */
export function encode(codes: readonly number[]): number {
  let index = 0;
  for (let i = codes.length - 1; i >= 0; i--) index = index * 24 + codes[i]!;
  return index;
}

const homeCode = (p: Piece) => (p.kind === "corner" ? p.id * 3 : p.id * 2);

/** Where each piece is now, as codes. */
export function codesOf(c: CubieState, pieces: readonly Piece[]): number[] {
  return pieces.map((p) => {
    if (p.kind === "corner") {
      const spot = c.cp.indexOf(p.id);
      return spot * 3 + c.co[spot]!;
    }
    const spot = c.ep.indexOf(p.id);
    return spot * 2 + c.eo[spot]!;
  });
}

export interface PieceTable {
  /** Positions in the search's piece list that this table covers. */
  of: number[];
  dist: Uint8Array;
}

/**
 * The fewest moves to put `pieces` home (or on `goals`, a code for each), for every place
 * they can be (built by BFS).
 */
export function buildTable(
  set: MoveSet,
  pieces: readonly Piece[],
  goals: readonly number[] = pieces.map(homeCode),
): Uint8Array {
  const n = pieces.length;
  const dist = new Uint8Array(24 ** n).fill(UNKNOWN);
  let frontier = [encode(goals)];
  dist[frontier[0]!] = 0;
  const codes = new Array<number>(n);
  const kinds = pieces.map((p) => p.kind);
  const moveCount = set.moves.length;
  for (let depth = 0; frontier.length > 0; depth++) {
    const next: number[] = [];
    for (const index of frontier) {
      let rest = index;
      for (let i = 0; i < n; i++) {
        codes[i] = rest % 24;
        rest = Math.floor(rest / 24);
      }
      for (let m = 0; m < moveCount; m++) {
        let moved = 0;
        for (let i = n - 1; i >= 0; i--) moved = moved * 24 + set.next(kinds[i]!, codes[i]!, m);
        if (dist[moved] === UNKNOWN) {
          dist[moved] = depth + 1;
          next.push(moved);
        }
      }
    }
    frontier = next;
  }
  return dist;
}

const AXIS: Partial<Record<MoveFamily, number>> = {
  R: 0,
  L: 0,
  Rw: 0,
  Lw: 0,
  M: 0,
  U: 1,
  D: 1,
  Uw: 1,
  Dw: 1,
  E: 1,
  F: 2,
  B: 2,
  Fw: 2,
  Bw: 2,
  S: 2,
};

/**
 * A search that puts a group of pieces home (or on `goals`, a code for each piece) with a set
 * of moves. `tables` each cover some
 * of the pieces; the guess is the largest. Moves of the same layer are never done twice in
 * a row, and moves on the same axis (which can be done in any order) only in one order.
 */
export class BlockSearch {
  private readonly tables: PieceTable[];
  private readonly kinds: Piece["kind"][];
  /** allowed[last * n + m]: may move m follow move last? (Row n is "no move yet".) */
  private readonly allowed: Uint8Array;

  constructor(
    readonly set: MoveSet,
    readonly pieces: readonly Piece[],
    groups: readonly (readonly number[])[],
    goals: readonly number[] = pieces.map(homeCode),
  ) {
    this.kinds = pieces.map((p) => p.kind);
    this.tables = groups.map((of) => ({
      of: [...of],
      dist: buildTable(
        set,
        of.map((i) => pieces[i]!),
        of.map((i) => goals[i]!),
      ),
    }));
    const n = set.moves.length;
    this.allowed = new Uint8Array((n + 1) * n);
    const order = (f: MoveFamily) => (AXIS[f] ?? 9) * 100 + Object.keys(AXIS).indexOf(f);
    for (let m = 0; m < n; m++) this.allowed[n * n + m] = 1;
    set.moves.forEach((a, i) =>
      set.moves.forEach((b, j) => {
        const sameAxis = AXIS[a.family] !== undefined && AXIS[a.family] === AXIS[b.family];
        const ok = a.family !== b.family && !(sameAxis && order(b.family) < order(a.family));
        this.allowed[i * n + j] = ok ? 1 : 0;
      }),
    );
  }

  /** The guess: at least this many moves are left (exact when one table covers every piece). */
  estimate(codes: readonly number[]): number {
    let h = 0;
    for (const t of this.tables) {
      let index = 0;
      for (let i = t.of.length - 1; i >= 0; i--) index = index * 24 + codes[t.of[i]!]!;
      const d = t.dist[index]!;
      if (d > h) h = d;
    }
    return h;
  }

  codes(c: CubieState): number[] {
    return codesOf(c, this.pieces);
  }

  /** A shortest list of moves that puts every piece home (or null past `maxDepth`). */
  solve(c: CubieState, maxDepth = 20): Move[] | null {
    const h0 = this.estimate(this.codes(c));
    if (h0 === UNKNOWN) throw new Error("These pieces can't be solved with these moves.");
    for (let bound = h0; bound <= maxDepth; bound++) {
      const found = this.searchAt(c, bound);
      if (found) return found;
    }
    return null;
  }

  /**
   * Moves (at most `bound` of them) that put every piece home, or null. One round of the
   * search, for callers that try several searches side by side, one length at a time.
   */
  searchAt(c: CubieState, bound: number): Move[] | null {
    const n = this.set.moves.length;
    const path: number[] = [];
    const search = (codes: number[], g: number, last: number): boolean => {
      const h = this.estimate(codes);
      if (h === 0) return true;
      if (g + h > bound) return false;
      const row = last * n;
      for (let m = 0; m < n; m++) {
        if (!this.allowed[row + m]) continue;
        const moved = codes.map((code, i) => this.set.next(this.kinds[i]!, code, m));
        path.push(m);
        if (search(moved, g + 1, m)) return true;
        path.pop();
      }
      return false;
    };
    return search(this.codes(c), 0, n) ? path.map((m) => this.set.moves[m]!) : null;
  }
}

/** Moves of these families, every amount. */
export function movesOf(families: readonly MoveFamily[]): Move[] {
  return families.flatMap((family) => ([1, 2, 3] as const).map((amount) => ({ family, amount })));
}
