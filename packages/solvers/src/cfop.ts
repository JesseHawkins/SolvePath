/**
 * CFOP, in full or in two looks (PLAN.md 6.4). Cross on the bottom, then
 * the four first-two-layer pairs, then the last layer. Every algorithm comes
 * from packages/algs, where it is machine-checked.
 *
 * All the thinking happens on the cube as seen, with the cross on the
 * bottom (D) and the last layer on top (U). Turning the whole cube with y
 * puts a different pair slot at the front right, where the F2L algorithms
 * work.
 */
import {
  BEGINNER,
  caseOf,
  defaultAlg,
  F2L,
  f2lKey,
  OLL,
  ollKey,
  PLL,
  pllKey,
  SOLVED_PLL,
  TWO_LOOK,
  type CaseEntry,
} from "@solvepath/algs";
import {
  applyMoves,
  cubieFromStickers,
  OPPOSITE_FACE,
  parseAlg,
  type CubeState,
  type CubieState,
  type Face,
  type Move,
} from "@solvepath/cube-core";
import { placeEdges } from "./edgetables";
import { holdWithUp } from "./hold";
import {
  allDone,
  crossDone,
  f2lDone,
  slotDone,
  topCornersOriented,
  topEdgesOriented,
  topOriented,
} from "./pieces";
import { moveCount, type SolveStage } from "./plan";
import { piecesAfter, ROTATIONS_Y, Tracker, U_TURNS } from "./tracker";

interface Choice {
  moves: Move[];
  algIds: string[];
  caseId?: string;
}

const best = (choices: Choice[]): Choice | undefined =>
  choices.reduce<Choice | undefined>(
    (a, b) => (a === undefined || moveCount(b.moves) < moveCount(a.moves) ? b : a),
    undefined,
  );

/** Each set's cases by key, with the default algorithm's moves. */
function byKey(entries: readonly CaseEntry[], key: (c: CubieState) => string) {
  const map = new Map<string, { entry: CaseEntry; moves: Move[] }>();
  for (const entry of entries) {
    const alg = preferredAlg(entry);
    map.set(key(cubieFromStickers(caseOf(alg))), { entry, moves: parseAlg(alg) });
  }
  return map;
}

/** The player's picks ("My algorithms"): case id → moves, each one of the case's own algorithms. */
let preferred: Readonly<Record<string, string>> = {};

/**
 * Uses these algorithms instead of the defaults, for cases that have them. A pick that
 * isn't one of the case's own checked algorithms is ignored.
 */
export function setPreferredAlgs(picks: Readonly<Record<string, string>>): void {
  preferred = { ...picks };
  tables = null;
}

function preferredAlg(entry: CaseEntry): string {
  const pick = preferred[entry.id];
  return pick !== undefined && entry.algs.some((a) => a.moves === pick) ? pick : defaultAlg(entry);
}

let tables: {
  f2l: ReturnType<typeof byKey>;
  oll: ReturnType<typeof byKey>;
  pll: ReturnType<typeof byKey>;
} | null = null;
function lookup() {
  tables ??= { f2l: byKey(F2L, f2lKey), oll: byKey(OLL, ollKey), pll: byKey(PLL, pllKey) };
  return tables;
}

const PULL_OUT = BEGINNER.find((a) => a.id === "beginner.pull-out")!;
const solvedSlots = (c: CubieState) => [0, 1, 2, 3].filter((k) => slotDone(c, k)).length;

// ---- F2L ----

/** Ways to solve one pair right now: turn the cube so it's at the front right, turn the top, do its case. */
function pairChoices(state: CubeState): Choice[] {
  const before = solvedSlots(piecesAfter(state, []));
  const out: Choice[] = [];
  for (const r of ROTATIONS_Y) {
    const c = piecesAfter(state, r);
    if (slotDone(c, 0)) continue;
    const corner = c.cp.indexOf(4);
    const edge = c.ep.indexOf(8);
    // Both pieces must be in the top layer or in their own slot (the 41 cases).
    if (!(corner < 4 || corner === 4) || !(edge < 4 || edge === 8)) continue;
    const found = lookup().f2l.get(f2lKey(c));
    if (!found) throw new Error("An F2L case is missing from the data. This is a bug.");
    for (const u of U_TURNS) {
      const moves = [...r, ...u, ...found.moves];
      const after = piecesAfter(state, moves);
      if (crossDone(after) && solvedSlots(after) === before + 1) {
        out.push({ moves, algIds: [found.entry.id], caseId: found.entry.id });
        break;
      }
    }
  }
  return out;
}

function solveF2l(t: Tracker): void {
  let number = solvedSlots(t.pieces());
  let prefix: Choice = { moves: [], algIds: [] };
  for (let guard = 0; !f2lDone(t.pieces()); guard++) {
    if (guard > 12) throw new Error("F2L didn't finish. This is a bug.");
    const after = applyMoves(t.state, prefix.moves);
    const pick = best(pairChoices(after));
    if (!pick) {
      // Every pair left has a piece stuck in another slot: bring one slot's pieces up first.
      const pulls = ROTATIONS_Y.filter((r) => !slotDone(piecesAfter(after, r), 0)).map((r) => {
        const moves = [...r, ...parseAlg(PULL_OUT.moves)];
        const next = best(pairChoices(applyMoves(after, moves)));
        return { moves, next };
      });
      const useful = pulls.filter((p) => p.next);
      const pull =
        useful.length > 0
          ? useful.reduce((a, b) =>
              moveCount(b.moves) + moveCount(b.next!.moves) <
              moveCount(a.moves) + moveCount(a.next!.moves)
                ? b
                : a,
            )
          : pulls[0]!;
      prefix = {
        moves: [...prefix.moves, ...pull.moves],
        algIds: [...prefix.algIds, PULL_OUT.id],
      };
      continue;
    }
    number++;
    t.push({
      kind: "f2l",
      number,
      moves: [...prefix.moves, ...pick.moves],
      algIds: [...prefix.algIds, ...pick.algIds],
      ...(pick.caseId ? { caseId: pick.caseId } : {}),
    });
    prefix = { moves: [], algIds: [] };
  }
}

// ---- Last layer ----

function firstThat(
  state: CubeState,
  options: { id: string; moves: string | Move[] }[],
  done: (c: CubieState) => boolean,
  afterTurns: readonly Move[][] = [[]],
): Choice | undefined {
  const choices: Choice[] = [];
  for (const option of options) {
    const alg = typeof option.moves === "string" ? parseAlg(option.moves) : option.moves;
    for (const u of U_TURNS) {
      for (const v of afterTurns) {
        const moves = [...u, ...alg, ...v];
        if (done(piecesAfter(state, moves))) choices.push({ moves, algIds: [option.id] });
      }
    }
  }
  return best(choices);
}

function mustFind(choice: Choice | undefined, what: string): Choice {
  if (!choice) throw new Error(`No algorithm solves this ${what}. This is a bug.`);
  return choice;
}

function finishTop(t: Tracker): void {
  if (allDone(t.pieces())) return;
  const turn = mustFind(
    best(
      U_TURNS.filter((u) => allDone(piecesAfter(t.state, u))).map((u) => ({
        moves: u,
        algIds: [],
      })),
    ),
    "top turn",
  );
  t.push({ kind: "auf", moves: turn.moves, algIds: [] });
}

function fullLastLayer(t: Tracker): void {
  const c = t.pieces();
  if (!topOriented(c)) {
    const found = lookup().oll.get(ollKey(c))!;
    const pick = mustFind(
      firstThat(
        t.state,
        [{ id: found.entry.id, moves: found.moves }],
        (a) => f2lDone(a) && topOriented(a),
      ),
      "OLL case",
    );
    t.push({ kind: "oll", moves: pick.moves, algIds: pick.algIds, caseId: found.entry.id });
  }
  const p = t.pieces();
  if (pllKey(p) !== SOLVED_PLL) {
    const found = lookup().pll.get(pllKey(p))!;
    const pick = mustFind(
      firstThat(t.state, [{ id: found.entry.id, moves: found.moves }], allDone, U_TURNS),
      "PLL case",
    );
    t.push({ kind: "pll", moves: pick.moves, algIds: pick.algIds, caseId: found.entry.id });
  }
  finishTop(t);
}

/** The top corners are in the right places, give or take a turn of the top (spots 0-3 go round in order). */
const cornersPlaced = (c: CubieState) =>
  [0, 1, 2, 3].some((n) => [0, 1, 2, 3].every((i) => (c.cp[i]! - i + 4) % 4 === n));

function twoLookLastLayer(t: Tracker): void {
  if (!topEdgesOriented(t.pieces())) {
    const pick = mustFind(
      firstThat(t.state, TWO_LOOK.edgeOrientation, (a) => f2lDone(a) && topEdgesOriented(a)),
      "edge shape",
    );
    t.push({ kind: "eo", moves: pick.moves, algIds: pick.algIds, caseId: pick.algIds[0]! });
  }
  if (!topCornersOriented(t.pieces())) {
    const pick = mustFind(
      firstThat(t.state, TWO_LOOK.cornerOrientation, (a) => f2lDone(a) && topOriented(a)),
      "corner shape",
    );
    t.push({ kind: "ocll", moves: pick.moves, algIds: pick.algIds, caseId: pick.algIds[0]! });
  }
  if (!cornersPlaced(t.pieces())) {
    const pick = mustFind(
      firstThat(
        t.state,
        TWO_LOOK.cornerPermutation,
        (a) => f2lDone(a) && topOriented(a) && cornersPlaced(a),
      ),
      "corner swap",
    );
    t.push({ kind: "cp", moves: pick.moves, algIds: pick.algIds, caseId: pick.algIds[0]! });
  }
  if (!U_TURNS.some((u) => allDone(piecesAfter(t.state, u)))) {
    const pick = mustFind(
      firstThat(t.state, TWO_LOOK.edgePermutation, allDone, U_TURNS),
      "edge swap",
    );
    t.push({ kind: "ep", moves: pick.moves, algIds: pick.algIds, caseId: pick.algIds[0]! });
  }
  finishTop(t);
}

export interface CfopOptions {
  twoLook: boolean;
  /** The face (of the solved cube) the cross is built on. */
  crossFace: Face;
}

/** CFOP stages for `state` (the real cube, in the user's frame). */
export function cfopStages(state: CubeState, options: CfopOptions): SolveStage[] {
  const t = new Tracker(state);
  t.push({ kind: "hold", moves: holdWithUp(state, OPPOSITE_FACE[options.crossFace]), algIds: [] });
  t.push({ kind: "cross", moves: placeEdges(t.pieces(), [4, 5, 6, 7]), algIds: [] });
  solveF2l(t);
  if (options.twoLook) twoLookLastLayer(t);
  else fullLastLayer(t);
  return t.stages;
}
