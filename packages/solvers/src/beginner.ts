/**
 * The Beginner method (PLAN.md 6.3), as a set of rules that follow the
 * lesson rather than a search, so each step can be explained:
 *
 * 1. White cross on top, one edge at a time (fewest turns for each edge).
 * 2. Flip the cube over: white on the bottom from now on.
 * 3. White corners: bring a corner above its spot, then repeat R U R' U'.
 * 4. Middle edges: the right or left insert.
 * 5. Yellow cross: F R U R' U' F' (line, then L shape, then dot).
 * 6. Yellow edges: R U R' U R U2 R' U.
 * 7. Yellow corners to their places: U R U' L' U R' U' L.
 * 8. Turn the yellow corners: R' D' R D, repeated, one corner at a time.
 *
 * Every algorithm comes from packages/algs, where it is machine-checked.
 */
import { BEGINNER } from "@solvepath/algs";
import {
  applyMoves,
  OPPOSITE_FACE,
  orientationOf,
  parseAlg,
  rotationTo,
  type CubeState,
  type CubieState,
  type Face,
  type Move,
} from "@solvepath/cube-core";
import { edgeDistance, placeEdges } from "./edgetables";
import { holdWithUp } from "./hold";
import {
  allDone,
  bottomCornersDone,
  crossDone,
  f2lDone,
  middleEdgeDone,
  topCrossEdgeDone,
  topEdgesOriented,
} from "./pieces";
import { moveCount, type SolveStage } from "./plan";
import { piecesAfter, ROTATIONS_Y, Tracker, U_TURNS } from "./tracker";

const alg = (id: string) => {
  const found = BEGINNER.find((a) => a.id === id);
  if (!found) throw new Error(`No beginner algorithm "${id}". This is a bug.`);
  return { id, moves: parseAlg(found.moves) };
};
const repeat = (moves: Move[], n: number) => Array.from({ length: n }, () => moves).flat();

interface Choice {
  moves: Move[];
  algIds: string[];
}
const shortest = (choices: Choice[]) =>
  choices.reduce<Choice | undefined>(
    (a, b) => (a === undefined || moveCount(b.moves) < moveCount(a.moves) ? b : a),
    undefined,
  );

// ---- 1. White cross on top ----

function whiteCross(t: Tracker): void {
  const placed: number[] = [];
  const c0 = t.pieces();
  for (const e of [0, 1, 2, 3]) if (topCrossEdgeDone(c0, e)) placed.push(e);
  while (placed.length < 4) {
    const c = t.pieces();
    const next = [0, 1, 2, 3]
      .filter((e) => !placed.includes(e))
      .map((e) => ({ e, d: edgeDistance(c, [...placed, e]) }))
      .reduce((a, b) => (b.d < a.d ? b : a));
    placed.push(next.e);
    t.push({
      kind: "beginner.cross",
      number: placed.length,
      moves: placeEdges(c, placed),
      algIds: [],
    });
  }
}

// ---- 3. White corners (white now on the bottom) ----

const CORNER = () => alg("beginner.corner");
const PULL_OUT = () => alg("beginner.pull-out");

/** Hold the corner's spot at the front right, turn the top so the corner is above it, repeat the 4 moves. */
function cornerChoices(state: CubeState): Choice[] {
  const trigger = CORNER();
  const out: Choice[] = [];
  for (const r of ROTATIONS_Y) {
    const c = piecesAfter(state, r);
    const where = c.cp.indexOf(4);
    if (where === 4 && c.co[4] === 0) continue;
    const tops = where < 4 ? U_TURNS : where === 4 ? [[]] : [];
    for (const u of tops) {
      if (where < 4 && piecesAfter(state, [...r, ...u]).cp[0] !== 4) continue;
      for (let n = 1; n <= 5; n++) {
        const moves = [...r, ...u, ...repeat(trigger.moves, n)];
        const after = piecesAfter(state, moves);
        if (after.cp[4] === 4 && after.co[4] === 0) {
          out.push({ moves, algIds: [trigger.id] });
          break;
        }
      }
    }
  }
  return out;
}

const cornersSolved = (c: CubieState) =>
  [4, 5, 6, 7].filter((i) => c.cp[i] === i && c.co[i] === 0).length;

function whiteCorners(t: Tracker): void {
  let number = cornersSolved(t.pieces());
  let prefix: Choice = { moves: [], algIds: [] };
  for (let guard = 0; !bottomCornersDone(t.pieces()); guard++) {
    if (guard > 12) throw new Error("White corners didn't finish. This is a bug.");
    const state = applyMoves(t.state, prefix.moves);
    const pick = shortest(cornerChoices(state));
    if (!pick) {
      // Every corner left is stuck in a wrong bottom spot: bring one up first.
      const r = ROTATIONS_Y.find((rot) => {
        const c = piecesAfter(state, rot);
        return !(c.cp[4] === 4 && c.co[4] === 0);
      })!;
      prefix = {
        moves: [...prefix.moves, ...r, ...PULL_OUT().moves],
        algIds: [...prefix.algIds, PULL_OUT().id],
      };
      continue;
    }
    number++;
    t.push({
      kind: "beginner.corners",
      number,
      moves: [...prefix.moves, ...pick.moves],
      algIds: [...prefix.algIds, ...pick.algIds],
    });
    prefix = { moves: [], algIds: [] };
  }
}

// ---- 4. Middle edges ----

const middleSolved = (c: CubieState) => [0, 1, 2, 3].filter((k) => middleEdgeDone(c, k)).length;
const bottomDone = (c: CubieState) => crossDone(c) && bottomCornersDone(c);

function middleEdges(t: Tracker): void {
  const inserts = [alg("beginner.edge-right"), alg("beginner.edge-left")];
  let number = middleSolved(t.pieces());
  let prefix: Choice = { moves: [], algIds: [] };
  for (let guard = 0; middleSolved(t.pieces()) < 4; guard++) {
    if (guard > 12) throw new Error("Middle edges didn't finish. This is a bug.");
    const state = applyMoves(t.state, prefix.moves);
    const before = middleSolved(piecesAfter(state, []));
    const choices: Choice[] = [];
    for (const r of ROTATIONS_Y) {
      for (const u of U_TURNS) {
        for (const insert of inserts) {
          const moves = [...r, ...u, ...insert.moves];
          const after = piecesAfter(state, moves);
          if (bottomDone(after) && middleSolved(after) === before + 1) {
            choices.push({ moves, algIds: [insert.id] });
          }
        }
      }
    }
    const pick = shortest(choices);
    if (!pick) {
      // The edges left are stuck in wrong middle spots: put any top edge in one to free it.
      const r = ROTATIONS_Y.find((rot) => !middleEdgeDone(piecesAfter(state, rot), 0))!;
      prefix = {
        moves: [...prefix.moves, ...r, ...inserts[0]!.moves],
        algIds: [...prefix.algIds, inserts[0]!.id],
      };
      continue;
    }
    number++;
    t.push({
      kind: "beginner.edges",
      number,
      moves: [...prefix.moves, ...pick.moves],
      algIds: [...prefix.algIds, ...pick.algIds],
    });
    prefix = { moves: [], algIds: [] };
  }
}

// ---- 5 to 7. The yellow side: try each way to hold or turn before each algorithm ----

/** The fewest applications (each after one of `before`, at most `most`) that reach `done`. */
function applications(
  state: CubeState,
  step: { id: string; moves: Move[] },
  before: readonly Move[][],
  done: (c: CubieState) => boolean,
  most: number,
  after: readonly Move[][] = [[]],
): Choice | undefined {
  let level: Move[][] = [[]];
  for (let k = 0; k <= most; k++) {
    const found = shortest(
      level.flatMap((moves) =>
        after
          .map((v) => [...moves, ...v])
          .filter((moves) => done(piecesAfter(state, moves)))
          .map((moves) => ({ moves, algIds: Array<string>(k).fill(step.id) })),
      ),
    );
    if (found) return found;
    level = level.flatMap((moves) => before.map((b) => [...moves, ...b, ...step.moves]));
  }
  return undefined;
}

function must(choice: Choice | undefined, what: string): Choice {
  if (!choice) throw new Error(`The ${what} step didn't finish. This is a bug.`);
  return choice;
}

const topEdgesHome = (c: CubieState) => [0, 1, 2, 3].every((i) => c.ep[i] === i && c.eo[i] === 0);
const topCornersHome = (c: CubieState) => [0, 1, 2, 3].every((i) => c.cp[i] === i);

function yellowSide(t: Tracker): void {
  const cross = must(
    applications(
      t.state,
      alg("beginner.yellow-cross"),
      ROTATIONS_Y,
      (c) => f2lDone(c) && topEdgesOriented(c),
      3,
    ),
    "yellow cross",
  );
  t.push({ kind: "beginner.yellow-cross", ...cross });

  const edges = must(
    applications(
      t.state,
      alg("beginner.yellow-edges"),
      U_TURNS,
      (c) => f2lDone(c) && topEdgesHome(c),
      3,
      U_TURNS,
    ),
    "yellow edges",
  );
  t.push({ kind: "beginner.yellow-edges", ...edges });

  const corners = must(
    applications(
      t.state,
      alg("beginner.yellow-corners"),
      ROTATIONS_Y,
      (c) => f2lDone(c) && topEdgesHome(c) && topCornersHome(c),
      3,
    ),
    "yellow corners",
  );
  t.push({ kind: "beginner.yellow-corners", ...corners });
}

// ---- 8. Turn the yellow corners ----

function orientCorners(t: Tracker): void {
  const twist = alg("beginner.orient-corner");
  let number = 0;
  for (let guard = 0; ; guard++) {
    if (guard > 4) throw new Error("Turning the yellow corners didn't finish. This is a bug.");
    // Turn the top (only the top) to bring the next wrong corner to the front right.
    const u = U_TURNS.find((turn) => piecesAfter(t.state, turn).co[0] !== 0);
    if (!u) break;
    const n = [2, 4].find(
      (k) => piecesAfter(t.state, [...u, ...repeat(twist.moves, k)]).co[0] === 0,
    );
    if (n === undefined) throw new Error("A yellow corner wouldn't turn. This is a bug.");
    number++;
    t.push({
      kind: "beginner.orient",
      number,
      moves: [...u, ...repeat(twist.moves, n)],
      algIds: [twist.id],
    });
  }
  const last = U_TURNS.find((u) => allDone(piecesAfter(t.state, u)));
  if (!last) throw new Error("The cube isn't solved after the last step. This is a bug.");
  t.push({ kind: "auf", moves: last, algIds: [] });
}

/** Beginner stages for `state` (the real cube, in the user's frame). `whiteFace` is the face to start with. */
export function beginnerStages(state: CubeState, whiteFace: Face): SolveStage[] {
  const t = new Tracker(state);
  t.push({ kind: "hold", moves: holdWithUp(state, whiteFace), algIds: [] });
  whiteCross(t);
  const front = orientationOf(t.state).front;
  t.push({
    kind: "beginner.flip",
    moves: rotationTo(t.state, { up: OPPOSITE_FACE[whiteFace], front }),
    algIds: [],
  });
  whiteCorners(t);
  middleEdges(t);
  yellowSide(t);
  orientCorners(t);
  return t.stages;
}
