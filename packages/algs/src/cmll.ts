/**
 * CMLL (Roux step 3, PLAN.md 6.5): the last-layer corners, solved while both side blocks
 * stay put. Edges in the top and the middle slice are free, and so are the middle slice's
 * centers (algorithms with r or M can move them). So a CMLL case is only about the top
 * four corners, up to a turn of the top before and after.
 *
 * Everything here works on pieces where they really are (no relabeling by centers),
 * because a CMLL algorithm can end with the middle slice turned.
 */
import {
  applyMoves,
  cubieFromStickers,
  invertMoves,
  parseAlg,
  solvedState,
  type CubieState,
  type Move,
} from "@solvepath/cube-core";
import { multiply } from "./cases";

const TOP_CORNERS = [0, 1, 2, 3];
/** The left block (DL, FL, BL edges; DLF, DBL corners) and the right block (DR, FR, BR; DFR, DRB). */
export const LEFT_BLOCK = { edges: [6, 9, 10], corners: [5, 6] } as const;
export const RIGHT_BLOCK = { edges: [4, 8, 11], corners: [4, 7] } as const;

const cubieOfMoves = (moves: readonly Move[]) =>
  cubieFromStickers(applyMoves(solvedState(), moves));
const U_TURNS = [0, 1, 2, 3].map((n) =>
  cubieOfMoves(n === 0 ? [] : [{ family: "U", amount: n as 1 | 2 | 3 }]),
);

/** The pieces of a block are home and turned right. */
export function blockSolved(
  c: CubieState,
  block: { edges: readonly number[]; corners: readonly number[] },
): boolean {
  return (
    block.edges.every((i) => c.ep[i] === i && c.eo[i] === 0) &&
    block.corners.every((i) => c.cp[i] === i && c.co[i] === 0)
  );
}

export const blocksSolved = (c: CubieState) =>
  blockSolved(c, LEFT_BLOCK) && blockSolved(c, RIGHT_BLOCK);

/** All eight corners home and turned right, after some turn of the top. */
export function cornersSolvedUpToTop(c: CubieState): boolean {
  return U_TURNS.some((u) => {
    const t = multiply(c, u);
    return t.cp.every((p, i) => p === i) && t.co.every((o) => o === 0);
  });
}

const cornerCode = (c: CubieState) => TOP_CORNERS.map((i) => `${c.cp[i]}${c.co[i]}`).join("");

/** CMLL key: the top corners, ignoring top turns before and after. */
export function cmllKey(c: CubieState): string {
  return U_TURNS.flatMap((before) =>
    U_TURNS.map((after) => cornerCode(multiply(multiply(after, c), before))),
  ).sort()[0]!;
}

/** The pieces an algorithm undoes, where they really are (no relabeling by centers). */
export function cmllCaseOf(alg: string): CubieState {
  return cubieOfMoves(invertMoves(parseAlg(alg)));
}

/** True if the algorithm keeps both blocks and solves the corners (up to a top turn). */
export function isCmllAlg(alg: string, from: CubieState = cmllCaseOf(alg)): boolean {
  const after = multiply(from, cubieOfMoves(parseAlg(alg)));
  return blocksSolved(after) && cornersSolvedUpToTop(after);
}

export const SOLVED_CMLL = cmllKey(cubieFromStickers(solvedState()));
