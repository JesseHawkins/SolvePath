/**
 * ZZ (PLAN.md 6.6). Hold the start color on the bottom, then:
 *
 * 1. EOLine: turn every edge right (so F and B are never needed again) and put the front
 *    and back bottom edges in (the line). Fewest face turns, from a full table.
 * 2. Left block with L, U, R; then the right block with only R and U (each by IDA*).
 *    These moves never flip an edge, so the top's edges come out turned right.
 * 3. Last layer: OCLL (the corners, from the OLL list) then PLL, the same data as CFOP.
 *
 * "Turned right" here is the usual one: F and B quarter turns flip edges, U, D, L, R don't.
 */
import {
  applyMoves,
  cubieFromStickers,
  FACE_MOVES,
  OPPOSITE_FACE,
  orientationOf,
  ORIENTATIONS,
  movePermutation,
  type CubeState,
  type CubieState,
  type Face,
  type Move,
} from "@solvepath/cube-core";
import { BlockSearch, corner, edge, MoveSet, movesOf } from "./blocks";
import { fullLastLayer } from "./cfop";
import { moveCount, type SolveStage } from "./plan";
import { piecesAfter, Tracker } from "./tracker";

const DF = 5;
const DB = 7;
const N = FACE_MOVES.length;

interface EoLineTable {
  /** Edge flips (12 bits) under each move. */
  flipNext: Uint16Array;
  /** Edge spot (0-11) under each move. */
  spotNext: Uint8Array;
  dist: Uint8Array;
}

let eoLine: EoLineTable | null = null;

const eoIndex = (flips: number, df: number, db: number) => (flips * 12 + df) * 12 + db;

function eoLineTable(): EoLineTable {
  if (eoLine) return eoLine;
  const flipNext = new Uint16Array(4096 * N);
  const spotNext = new Uint8Array(12 * N);
  FACE_MOVES.forEach((move, m) => {
    const c = cubieFromStickers(movePermutation(move));
    for (let i = 0; i < 12; i++) spotNext[c.ep[i]! * N + m] = i;
    for (let f = 0; f < 4096; f++) {
      let out = 0;
      for (let i = 0; i < 12; i++) out |= (((f >> c.ep[i]!) & 1) ^ c.eo[i]!) << i;
      flipNext[f * N + m] = out;
    }
  });
  const dist = new Uint8Array(4096 * 144).fill(255);
  let frontier = [eoIndex(0, DF, DB)];
  dist[frontier[0]!] = 0;
  for (let d = 0; frontier.length > 0; d++) {
    const next: number[] = [];
    for (const s of frontier) {
      const db = s % 12;
      const df = Math.floor(s / 12) % 12;
      const flips = Math.floor(s / 144);
      for (let m = 0; m < N; m++) {
        const t = eoIndex(flipNext[flips * N + m]!, spotNext[df * N + m]!, spotNext[db * N + m]!);
        if (dist[t] === 255) {
          dist[t] = d + 1;
          next.push(t);
        }
      }
    }
    frontier = next;
  }
  eoLine = { flipNext, spotNext, dist };
  return eoLine;
}

/** Fewest face turns to EOLine, and the moves. */
function solveEoLine(c: CubieState): Move[] {
  const t = eoLineTable();
  let flips = 0;
  c.eo.forEach((f, i) => (flips |= f << i));
  let df = c.ep.indexOf(DF);
  let db = c.ep.indexOf(DB);
  let d = t.dist[eoIndex(flips, df, db)]!;
  const moves: Move[] = [];
  while (d > 0) {
    let stepped = false;
    for (let m = 0; m < N; m++) {
      const nf = t.flipNext[flips * N + m]!;
      const ndf = t.spotNext[df * N + m]!;
      const ndb = t.spotNext[db * N + m]!;
      if (t.dist[eoIndex(nf, ndf, ndb)] === d - 1) {
        moves.push(FACE_MOVES[m]!);
        [flips, df, db] = [nf, ndf, ndb];
        d--;
        stepped = true;
        break;
      }
    }
    if (!stepped) throw new Error("The EOLine table has a gap. This is a bug.");
  }
  return moves;
}

let searches: { left: BlockSearch; right: BlockSearch } | null = null;
function blockSearches() {
  searches ??= {
    left: new BlockSearch(
      new MoveSet(movesOf(["L", "U", "R"])),
      [edge(6), edge(9), edge(10), corner(5), corner(6)],
      [
        [0, 1, 2],
        [1, 2, 3, 4],
      ],
    ),
    right: new BlockSearch(
      new MoveSet(movesOf(["R", "U"])),
      [edge(4), edge(8), edge(11), corner(4), corner(7)],
      [
        [0, 1, 2],
        [1, 2, 3, 4],
      ],
    ),
  };
  return searches;
}

/** Builds every table ZZ needs, so the first solve is quick. */
export function warmUpZz(): void {
  eoLineTable();
  blockSearches();
}

/** Every edge turned right and the front and back bottom edges home. */
export function eoLineDone(c: CubieState): boolean {
  return c.eo.every((f) => f === 0) && c.ep[DF] === DF && c.ep[DB] === DB;
}

/** ZZ stages for `state` (the real cube, in the user's frame), with `face` on the bottom. */
export function zzStages(state: CubeState, face: Face): SolveStage[] {
  const { left, right } = blockSearches();
  const options = ORIENTATIONS.filter(
    (o) => orientationOf(applyMoves(state, o.rotation)).up === OPPOSITE_FACE[face],
  ).map((o) => {
    const held = applyMoves(state, o.rotation);
    const line = solveEoLine(piecesAfter(held, []));
    const lb = left.solve(piecesAfter(held, line))!;
    const rb = right.solve(piecesAfter(held, [...line, ...lb]))!;
    // A step that's already done is never undone to save a move or two.
    const built = line.length > 0 ? 0 : lb.length > 0 ? 1 : rb.length > 0 ? 2 : 3;
    return { hold: o.rotation, line, lb, rb, built, size: moveCount([...line, ...lb, ...rb]) };
  });
  const pick = options.reduce((a, b) =>
    b.built > a.built || (b.built === a.built && b.size < a.size) ? b : a,
  );
  const t = new Tracker(state);
  t.push({ kind: "hold", moves: pick.hold, algIds: [] });
  t.push({ kind: "zz.eoline", moves: pick.line, algIds: [] });
  t.push({ kind: "zz.left", moves: pick.lb, algIds: [] });
  t.push({ kind: "zz.right", moves: pick.rb, algIds: [] });
  fullLastLayer(t, "ocll");
  return t.stages;
}
