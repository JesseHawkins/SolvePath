/**
 * Case trainers (spec 5.7, PLAN.md 8.1): a cube showing one OLL, PLL, or CMLL case, with the
 * rest of the cube solved, made from solved by legal moves. For OLL a random PLL comes first,
 * so the side colors don't give the case away. For CMLL the top and middle edges are mixed
 * up first (only M2 and U turns, so the blocks and centers stay), for the same reason.
 */
import {
  blocksSolved,
  caseById,
  caseOf,
  cmllCaseOf,
  cmllKey,
  defaultAlg,
  firstTwoLayersSolved,
  ollKey,
  pllKey,
  PLL,
  SOLVED_OLL,
  type CaseEntry,
} from "@solvepath/algs";
import {
  applyMoves,
  asSeen,
  cubieFromStickers,
  invertMoves,
  parseAlg,
  solvedState,
  type CubeState,
  type Move,
} from "@solvepath/cube-core";
import { pick } from "./random";
import { setupMoves } from "./setup";

const U_TURNS: readonly Move[][] = [
  [],
  [{ family: "U", amount: 1 }],
  [{ family: "U", amount: 2 }],
  [{ family: "U", amount: 3 }],
];

export interface CaseCube {
  caseId: string;
  /** The cube showing the case (white on the bottom, as you'd see it while solving). */
  state: CubeState;
  /** Moves that make it from a solved cube (white on top, green in front). */
  setup: Move[];
}

const M2: Move = { family: "M", amount: 2 };

/** The moves (from solved) that make a case on the top layer, before any flip. */
function caseScramble(entry: CaseEntry, random: () => number): Move[] {
  const scramble: Move[] = [];
  if (entry.set === "oll") scramble.push(...parseAlg(defaultAlg(pick(PLL, random))));
  if (entry.set === "cmll") {
    scramble.push(M2, ...pick(U_TURNS, random), M2, ...pick(U_TURNS.slice(1), random));
  }
  scramble.push(
    ...pick(U_TURNS, random),
    ...invertMoves(parseAlg(defaultAlg(entry))),
    ...pick(U_TURNS, random),
  );
  if (entry.set === "cmll") scramble.push(...centersHome(scramble));
  return scramble;
}

/** M turns that put the middle centers back home (CMLL algorithms with M or r can move them). */
function centersHome(moves: readonly Move[]): Move[] {
  for (const amount of [0, 1, 2, 3] as const) {
    const fix: Move[] = amount === 0 ? [] : [{ family: "M", amount }];
    const c = cubieFromStickers(applyMoves(solvedState(), [...moves, ...fix]));
    if (c.centers.every((v, i) => v === i)) return fix;
  }
  throw new Error("The middle centers can't be put back. This is a bug.");
}

/** True if the cube (made from solved without turning it over) shows this case on top. */
export function showsCase(entry: CaseEntry, state: CubeState): boolean {
  const c = cubieFromStickers(asSeen(state));
  if (entry.set === "cmll") {
    return blocksSolved(c) && cmllKey(c) === cmllKey(cmllCaseOf(defaultAlg(entry)));
  }
  const want = cubieFromStickers(caseOf(defaultAlg(entry)));
  if (!firstTwoLayersSolved(c)) return false;
  if (entry.set === "oll") return ollKey(c) === ollKey(want);
  if (entry.set === "pll") return ollKey(c) === SOLVED_OLL && pllKey(c) === pllKey(want);
  return false;
}

/**
 * The cube for a case, as you'd see it while solving: white on the bottom, the case on
 * the yellow top. Made from solved: turn it over (x2), then the case's scramble.
 */
export function caseCube(
  id: string,
  random: () => number = Math.random,
  withSetup = true,
): CaseCube {
  const entry = caseById(id);
  if (!entry) throw new Error(`No case "${id}"`);
  const scramble = caseScramble(entry, random);
  if (!showsCase(entry, applyMoves(solvedState(), scramble))) {
    throw new Error(`The cube for ${id} isn't that case. This is a bug.`);
  }
  const state = applyMoves(solvedState(), [{ family: "x", amount: 2 }, ...scramble]);
  return { caseId: id, state, setup: withSetup ? setupMoves(state) : [] };
}
