/**
 * Checks on the cube as seen (centers home), with the first layer on the
 * bottom (D) and the last layer on top (U), as CFOP and the second half of
 * the Beginner method hold it. Spots use Kociemba's numbering: corners URF
 * UFL ULB UBR DFR DLF DBL DRB, edges UR UF UL UB DR DF DL DB FR FL BL BR.
 * Slot k (0-3: front right, front left, back left, back right) is corner
 * 4+k and edge 8+k.
 */
import type { CubieState } from "@solvepath/cube-core";

const cornerHome = (c: CubieState, i: number) => c.cp[i] === i && c.co[i] === 0;
const edgeHome = (c: CubieState, i: number) => c.ep[i] === i && c.eo[i] === 0;

export const crossDone = (c: CubieState) => [4, 5, 6, 7].every((i) => edgeHome(c, i));
export const slotDone = (c: CubieState, k: number) => cornerHome(c, 4 + k) && edgeHome(c, 8 + k);
export const bottomCornersDone = (c: CubieState) => [4, 5, 6, 7].every((i) => cornerHome(c, i));
export const middleEdgeDone = (c: CubieState, k: number) => edgeHome(c, 8 + k);
export const f2lDone = (c: CubieState) => crossDone(c) && [0, 1, 2, 3].every((k) => slotDone(c, k));

/** Top layer turned right: every top piece shows its top color on top. */
export const topOriented = (c: CubieState) =>
  [0, 1, 2, 3].every((i) => c.co[i] === 0 && c.eo[i] === 0);
export const topEdgesOriented = (c: CubieState) => [0, 1, 2, 3].every((i) => c.eo[i] === 0);
export const topCornersOriented = (c: CubieState) => [0, 1, 2, 3].every((i) => c.co[i] === 0);
export const allDone = (c: CubieState) =>
  c.cp.every((p, i) => p === i) &&
  c.ep.every((p, i) => p === i) &&
  c.co.every((v) => v === 0) &&
  c.eo.every((v) => v === 0);

/** Beginner cross on top: the four top edges home. */
export const topCrossEdgeDone = (c: CubieState, i: number) => edgeHome(c, i);
