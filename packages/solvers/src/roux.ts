/**
 * Roux (PLAN.md 6.5). Hold the start color on the bottom, then:
 *
 * 1. First block: a 1x2x3 block on the left (fewest face turns, IDA*).
 * 2. Second block: the same on the right, with only R, r, U, and M, so the first block stays.
 * 3. CMLL: the top four corners, by case, from the checked CMLL list (packages/algs).
 * 4. Last six edges, with only M and U, in the order people learn it:
 *    4a turn the edges right, 4b put the left and right top edges in, 4c the last four.
 *    Each part is the fewest moves to its own goal (full tables of every position).
 *
 * M moves the middle centers, so "as seen" (which names faces by their centers) would
 * think the cube had been turned over. So after the hold, everything here works on the
 * cube in that fixed hold: the left and right centers never move, and the blocks are
 * placed next to them.
 */
import {
  CMLL,
  blocksSolved,
  blockSolved,
  cmllKey,
  cornersSolvedUpToTop,
  LEFT_BLOCK,
} from "@solvepath/algs";
import {
  applyMoves,
  compose,
  CENTER_STICKERS,
  FACES,
  invert,
  cubieFromStickers,
  FACE_MOVES,
  invertMoves,
  ORIENTATIONS,
  parseAlg,
  solvedState,
  type CubeState,
  type CubieState,
  type Face,
  type Move,
} from "@solvepath/cube-core";
import { BlockSearch, corner, edge, MoveSet, movesOf } from "./blocks";
import { moveCount, type SolveStage } from "./plan";
import { picksVersion, preferredAlg } from "./preferred";
import { mergeTurns, U_TURNS } from "./tracker";

// ---- Blocks ----

let searches: { first: BlockSearch; second: BlockSearch } | null = null;
function blockSearches() {
  searches ??= {
    // DL, FL, BL edges and DLF, DBL corners; guesses from the three edges, and the two pairs.
    first: new BlockSearch(
      new MoveSet(FACE_MOVES),
      [edge(6), edge(9), edge(10), corner(5), corner(6)],
      [
        [0, 1, 2],
        [1, 2, 3, 4],
      ],
    ),
    // DR, FR, BR edges and DFR, DRB corners, with R, r, U, M.
    second: new BlockSearch(
      new MoveSet(movesOf(["R", "Rw", "U", "M"])),
      [edge(4), edge(8), edge(11), corner(4), corner(7)],
      [
        [0, 1, 2],
        [1, 2, 3, 4],
      ],
    ),
  };
  return searches;
}

// ---- CMLL ----

let cmllTable: { version: number; byKey: Map<string, { id: string; moves: Move[] }> } | null = null;
function cmllLookup() {
  if (cmllTable?.version !== picksVersion()) {
    const byKey = new Map<string, { id: string; moves: Move[] }>();
    for (const entry of CMLL) {
      const moves = parseAlg(preferredAlg(entry));
      byKey.set(cmllKey(cubieFromStickers(applyMoves(solvedState(), invertMoves(moves)))), {
        id: entry.id,
        moves,
      });
    }
    cmllTable = { version: picksVersion(), byKey };
  }
  return cmllTable.byKey;
}

// ---- Last six edges ----

/** The six edges left: UR, UF, UL, UB, DF, DB. */
const LSE_SPOTS = [0, 1, 2, 3, 5, 7];
const LSE_INDEX = new Map(LSE_SPOTS.map((s, i) => [s, i]));
const LSE_MOVES = movesOf(["U", "M"]);
const N_MOVES = LSE_MOVES.length;
const FACT = [1, 1, 2, 6, 24, 120, 720];
const SIZE = 720 * 64 * 4 * 4;

function permIndex(p: readonly number[]): number {
  let index = 0;
  for (let i = 0; i < 6; i++) {
    let smaller = 0;
    for (let j = i + 1; j < 6; j++) if (p[j]! < p[i]!) smaller++;
    index += smaller * FACT[5 - i]!;
  }
  return index;
}
function permOf(index: number): number[] {
  const left = [0, 1, 2, 3, 4, 5];
  const out: number[] = [];
  for (let i = 0; i < 6; i++) {
    const f = FACT[5 - i]!;
    const k = Math.floor(index / f);
    index %= f;
    out.push(left.splice(k, 1)[0]!);
  }
  return out;
}

const cubieOf = (moves: readonly Move[]) => cubieFromStickers(applyMoves(solvedState(), moves));
const M_TURNS = [0, 1, 2, 3].map((n) =>
  cubieOf(n === 0 ? [] : [{ family: "M", amount: n as 1 | 2 | 3 }]),
);
const U_CUBIES = U_TURNS.map(cubieOf);
const sameCenters = (a: CubieState, b: CubieState) => a.centers.every((v, i) => v === b.centers[i]);
const sameCorners = (a: CubieState, b: CubieState) =>
  a.cp.every((v, i) => v === b.cp[i]) && a.co.every((v, i) => v === b.co[i]);

interface LseTables {
  edgeNext: Int32Array;
  centerNext: Uint8Array;
  topNext: Uint8Array;
  /** Fewest moves to: 4a edges turned right, 4b left and right edges in, 4c solved. */
  toEo: Uint8Array;
  toSides: Uint8Array;
  toSolved: Uint8Array;
}

let lse: LseTables | null = null;

function lseTables(): LseTables {
  if (lse) return lse;
  const moveCubies = LSE_MOVES.map((m) => cubieOf([m]));
  // Edges: (permutation, flips) = 720 * 64, under each move.
  const edgeNext = new Int32Array(720 * 64 * N_MOVES);
  for (let pi = 0; pi < 720; pi++) {
    const p = permOf(pi);
    for (let o = 0; o < 64; o++) {
      moveCubies.forEach((mc, m) => {
        const np: number[] = [];
        let no = 0;
        LSE_SPOTS.forEach((spot, j) => {
          const from = LSE_INDEX.get(mc.ep[spot]!)!;
          np.push(p[from]!);
          no |= (((o >> from) & 1) ^ mc.eo[spot]!) << j;
        });
        edgeNext[(pi * 64 + o) * N_MOVES + m] = permIndex(np) * 64 + no;
      });
    }
  }
  const centerNext = new Uint8Array(4 * N_MOVES);
  const topNext = new Uint8Array(4 * N_MOVES);
  for (let k = 0; k < 4; k++) {
    moveCubies.forEach((mc, m) => {
      const centers = { ...M_TURNS[k]!, centers: mc.centers.map((c) => M_TURNS[k]!.centers[c]!) };
      centerNext[k * N_MOVES + m] = M_TURNS.findIndex((t) => sameCenters(t, centers));
      const u = U_CUBIES[k]!;
      const corners = {
        ...u,
        cp: mc.cp.map((c) => u.cp[c]!),
        co: mc.cp.map((c, i) => (u.co[c]! + mc.co[i]!) % 3),
      };
      topNext[k * N_MOVES + m] = U_CUBIES.findIndex((t) => sameCorners(t, corners));
    });
  }
  const step = (s: number, m: number) => {
    const top = s % 4;
    const center = (s >> 2) % 4;
    const edges = s >> 4;
    return (
      (edgeNext[edges * N_MOVES + m]! << 4) |
      (centerNext[center * N_MOVES + m]! << 2) |
      topNext[top * N_MOVES + m]!
    );
  };
  const closure = (moves: number[], from: number[]) => {
    const seen = new Set(from);
    let frontier = from;
    while (frontier.length > 0) {
      const next: number[] = [];
      for (const s of frontier) {
        for (const m of moves) {
          const t = step(s, m);
          if (!seen.has(t)) {
            seen.add(t);
            next.push(t);
          }
        }
      }
      frontier = next;
    }
    return seen;
  };
  const distanceTo = (goal: Iterable<number>) => {
    const dist = new Uint8Array(SIZE).fill(255);
    let frontier = [...goal];
    for (const s of frontier) dist[s] = 0;
    for (let d = 0; frontier.length > 0; d++) {
      const next: number[] = [];
      for (const s of frontier) {
        for (let m = 0; m < N_MOVES; m++) {
          const t = step(s, m);
          if (dist[t] === 255) {
            dist[t] = d + 1;
            next.push(t);
          }
        }
      }
      frontier = next;
    }
    return dist;
  };
  const index = (family: string, amount: number) =>
    LSE_MOVES.findIndex((m) => m.family === family && m.amount === amount);
  const solved = 0;
  // 4a: what U and M2 alone can solve (edges turned right, centers on top and bottom).
  const eoDone = closure([index("U", 1), index("U", 2), index("U", 3), index("M", 2)], [solved]);
  // 4b: and what M and U2 alone can solve (the left and right top edges in place).
  const sidesDone = [
    ...closure([index("M", 1), index("M", 2), index("M", 3), index("U", 2)], [solved]),
  ].filter((s) => eoDone.has(s));
  lse = {
    edgeNext,
    centerNext,
    topNext,
    toEo: distanceTo(eoDone),
    toSides: distanceTo(sidesDone),
    toSolved: distanceTo([solved]),
  };
  return lse;
}

/** The last-six-edges position of a cube whose blocks and corners are done (up to a top turn). */
function lseState(c: CubieState): number {
  const p = LSE_SPOTS.map((spot) => {
    const i = LSE_INDEX.get(c.ep[spot]!);
    if (i === undefined) throw new Error("A block edge is in the last six edges. This is a bug.");
    return i;
  });
  let o = 0;
  LSE_SPOTS.forEach((spot, j) => (o |= c.eo[spot]! << j));
  const center = M_TURNS.findIndex((t) => sameCenters(t, c));
  const top = U_CUBIES.findIndex((t) => sameCorners(t, c));
  if (center < 0 || top < 0) throw new Error("The cube isn't ready for the last six edges.");
  return ((((permIndex(p) * 64 + o) << 2) | center) << 2) | top;
}

function descend(table: Uint8Array, start: number): Move[] {
  const t = lseTables();
  const moves: Move[] = [];
  let s = start;
  let d = table[s]!;
  if (d === 255) throw new Error("This last-six-edges position can't be solved. This is a bug.");
  while (d > 0) {
    let stepped = false;
    for (let m = 0; m < N_MOVES; m++) {
      const next =
        (t.edgeNext[(s >> 4) * N_MOVES + m]! << 4) |
        (t.centerNext[((s >> 2) % 4) * N_MOVES + m]! << 2) |
        t.topNext[(s % 4) * N_MOVES + m]!;
      if (table[next] === d - 1) {
        moves.push(LSE_MOVES[m]!);
        s = next;
        d--;
        stepped = true;
        break;
      }
    }
    if (!stepped) throw new Error("The last-six-edges table has a gap. This is a bug.");
  }
  return moves;
}

// ---- The method ----

/** Builds every table Roux needs (about a fifth of a second), so the first solve is quick. */
export function warmUpRoux(): void {
  blockSearches();
  lseTables();
  cmllLookup();
}

/** The face whose center is at `spot`. */
const centerAt = (state: CubeState, spot: Face): Face =>
  FACES[Math.floor(state[CENTER_STICKERS[spot]]! / 9)]!;

/**
 * The cube in a Roux hold: pieces named as if the blocks' bottom color (`face`) were on
 * the bottom, next to the left and right centers the cube really has. The middle centers
 * can be a quarter or half turn away (after M turns), so this isn't always "as seen".
 * Null if the left and right centers aren't beside `face`.
 */
export function rouxView(held: CubeState, face: Face): CubeState | null {
  const left = centerAt(held, "L");
  const frame = ORIENTATIONS.map((o) => applyMoves(solvedState(), o.rotation)).find(
    (r) => centerAt(r, "D") === face && centerAt(r, "L") === left,
  );
  return frame ? compose(invert(frame), held) : null;
}

/** How far the middle centers are from home, in quarter turns (0, 1, or 2). */
function centerOffset(view: CubeState): number {
  const c = cubieFromStickers(view);
  const k = M_TURNS.findIndex((t) => sameCenters(t, c));
  return k === 3 ? 1 : k;
}

/**
 * Starting a solve in a hold whose middle centers aren't home is odd for a fresh cube,
 * so it must save more than this many moves (it does, by far, when the blocks are built).
 */
const OFF_CENTER_COST = 4;

const piecesOf = (seen: CubeState) => cubieFromStickers(seen);

/** What each Roux stage has done by its end (pieces in the fixed hold). */
export function rouxStageDone(kind: string, c: CubieState): boolean {
  switch (kind) {
    case "roux.fb":
      return blockSolved(c, LEFT_BLOCK);
    case "roux.sb":
      return blocksSolved(c);
    case "roux.cmll":
      return blocksSolved(c) && cornersSolvedUpToTop(c);
    case "roux.eo":
      return blocksSolved(c) && cornersSolvedUpToTop(c) && lseTables().toEo[lseState(c)] === 0;
    case "roux.ulur":
      return blocksSolved(c) && cornersSolvedUpToTop(c) && lseTables().toSides[lseState(c)] === 0;
    default:
      return blocksSolved(c) && cornersSolvedUpToTop(c) && lseTables().toSolved[lseState(c)] === 0;
  }
}

/** Roux stages for `state` (the real cube, in the user's frame), first block on `face`. */
export function rouxStages(state: CubeState, face: Face): SolveStage[] {
  const { first, second } = blockSearches();
  // Try each hold with this face on the bottom; keep the one with the shortest blocks.
  // Try each hold with the left and right centers beside this face (16 of the 24 holds:
  // the middle centers may be off after M turns); keep the one with the shortest blocks.
  const options = ORIENTATIONS.flatMap(({ rotation: hold }) => {
    const seen = rouxView(applyMoves(state, hold), face);
    if (!seen) return [];
    const fb = first.solve(piecesOf(seen))!;
    const sb = second.solve(piecesOf(applyMoves(seen, fb)))!;
    const cost = moveCount(fb) + moveCount(sb) + (centerOffset(seen) > 0 ? OFF_CENTER_COST : 0);
    // A block that's already built is never broken up to save a move or two.
    const built = fb.length > 0 ? 0 : sb.length > 0 ? 1 : 2;
    return [{ hold, seen, fb, sb, cost, built }];
  });
  const pick = options.reduce((a, b) =>
    b.built > a.built || (b.built === a.built && b.cost < a.cost) ? b : a,
  );
  const stages: SolveStage[] = [
    { kind: "hold", moves: pick.hold, algIds: [] },
    { kind: "roux.fb", moves: mergeTurns(pick.fb), algIds: [] },
    { kind: "roux.sb", moves: mergeTurns(pick.sb), algIds: [] },
  ];
  let seen = applyMoves(pick.seen, [...pick.fb, ...pick.sb]);

  // CMLL: look the case up, then try each top turn first; keep the shortest that works.
  const c = piecesOf(seen);
  if (!cornersSolvedUpToTop(c)) {
    const found = cmllLookup().get(cmllKey(c));
    if (!found) throw new Error("A CMLL case is missing from the data. This is a bug.");
    const tries = U_TURNS.map((u) => [...u, ...found.moves]).filter((moves) => {
      const after = piecesOf(applyMoves(seen, moves));
      return blocksSolved(after) && cornersSolvedUpToTop(after);
    });
    const moves = tries.reduce((a, b) => (moveCount(b) < moveCount(a) ? b : a));
    stages.push({ kind: "roux.cmll", moves, algIds: [found.id], caseId: found.id });
    seen = applyMoves(seen, moves);
  }

  // Last six edges.
  const t = lseTables();
  for (const [kind, table] of [
    ["roux.eo", t.toEo],
    ["roux.ulur", t.toSides],
    ["roux.lse", t.toSolved],
  ] as const) {
    const moves = descend(table, lseState(piecesOf(seen)));
    if (moves.length === 0) continue;
    stages.push({ kind, moves: mergeTurns(moves), algIds: [] });
    seen = applyMoves(seen, moves);
  }
  return stages;
}
