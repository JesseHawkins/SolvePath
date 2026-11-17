/**
 * Putting a cube together from two corner pictures (PLAN.md 5.5, two-corner
 * scan), plus any extra face pictures asked for when we weren't sure.
 *
 * The first picture shows the three faces around one corner. We call the
 * cube "held" so that corner is UFR (top face U, lower left F, lower right
 * R). The second picture shows the opposite corner, DBL, turned one of
 * exactly three ways, so we try all three.
 *
 * Colors are only compared once both pictures are in. Then every color is
 * on the screen 8 times (centers aside), and we sort the 48 non-center
 * stickers into 6 groups of 8, judging colors against each other, not
 * against a fixed chart. Center caps (logos, round caps) don't decide the
 * groups. Each center is then matched to a group, all six at once, so one
 * odd-looking center (a logo) just takes the group that's left.
 */
import {
  applyMoves,
  CENTER_STICKERS,
  CORNER_STICKERS,
  FACES,
  facelets,
  ORIENTATIONS,
  solvedState,
  stickersFromCubie,
  type CubeState,
  type CubieState,
  type Face,
} from "@solvepath/cube-core";
import { balancedClusters } from "./cluster";
import { colorDistance, type Lab } from "./color";
import { assign } from "./hungarian";
import { bestValidCube } from "./pieces";

/** Stickers read from one picture (null = couldn't read it, like shine). */
export type Reading = readonly (Lab | null)[];

/** A corner picture read both ways: as the camera gave it, and as if flipped left to right. */
export interface CornerReading {
  normal: Reading;
  flipped: Reading;
}

/** An extra face picture: the face we asked for, its 9 stickers in camera order. */
export interface ExtraReading {
  face: Face;
  samples: Reading;
}

export interface TwoCornerInput {
  corners: readonly [CornerReading, CornerReading];
  extras?: readonly ExtraReading[];
  /** True if the camera picture is flipped. "unknown" uses `knownColors` to decide. */
  mirrored: boolean | "unknown";
  knownColors?: Readonly<Record<Face, Lab>> | null;
}

export type TwoCornerResult =
  | {
      ok: true;
      /** The cube as held for the first picture (that corner is UFR). */
      state: CubeState;
      cubie: CubieState;
      cost: number;
      /** Cost of the best different answer. */
      runnerUp: number;
      /** True if the best answer isn't clearly better than the next one. */
      unsure: boolean;
      /** If unsure: the face to show in one more picture. */
      askFace: Face | null;
      faceColors: Record<Face, Lab>;
      mirrored: boolean;
    }
  | { ok: false; reason: "impossible-colors" };

/** How much better the best answer must be to count as sure. */
export const SURE_MARGIN = 10;

const NOISE = 0.03;
const CAP = 16;
const fitCost = (color: Lab | null, group: Lab) =>
  color ? Math.min(CAP, (colorDistance(color, group) / NOISE) ** 2) : 0;

const CENTERS = FACES.map((f) => CENTER_STICKERS[f]);
const IS_CENTER = new Set(CENTERS);

/**
 * The three ways the cube can be turned for the second picture: each puts
 * the opposite corner (DBL) where the first corner (UFR) was. For each, the
 * sticker we see at a first-picture position, as a first-picture sticker.
 */
const SECOND_VIEWS: number[][] = (() => {
  const dbl = new Set(CORNER_STICKERS[6]);
  const ufrTop = CORNER_STICKERS[0]![0]!;
  return ORIENTATIONS.map((o) => Array.from(applyMoves(solvedState(), o.rotation))).filter(
    (moved) => dbl.has(moved[ufrTop]!),
  );
})();

/** The face of the cube's center at a face's middle, after a whole-cube turn. */
const centerFace = (moved: ArrayLike<number>, at: Face): Face =>
  FACES[Math.floor(moved[CENTER_STICKERS[at]]! / 9)]!;

/**
 * The colors to show in the guide for the second picture, as [top, lower
 * right, lower left] (the order the corner faces are read in), or null.
 *
 * `centers` are the first picture's three center colors (top, lower right,
 * lower left). We find which of the 24 ways of holding a standard cube fits
 * them best. A real cube's colors always go round a corner the same way, so
 * even if red and orange look alike, the other two colors settle which is
 * which. Then we show the opposite corner turned so the face opposite the
 * first top is on top.
 *
 * `known` is each standard face's usual color; `names` its color name.
 */
export function secondCornerColors<N>(
  centers: readonly [Lab, Lab, Lab],
  known: Readonly<Record<Face, Lab>>,
  names: Readonly<Record<Face, N>>,
): [N, N, N] {
  const spots: Face[] = ["U", "R", "F"];
  let best = ORIENTATIONS[0]!;
  let bestCost = Infinity;
  for (const o of ORIENTATIONS) {
    const held = applyMoves(solvedState(), o.rotation);
    const cost = spots.reduce(
      (sum, spot, i) => sum + colorDistance(centers[i]!, known[centerFace(held, spot)]),
      0,
    );
    if (cost < bestCost) {
      bestCost = cost;
      best = o;
    }
  }
  const held = applyMoves(solvedState(), best.rotation);
  // The turn for the second picture that puts the face opposite the first top on top.
  const view = SECOND_VIEWS.find((v) => centerFace(v, "U") === "D")!;
  return spots.map((spot) => names[centerFace(held, centerFace(view, spot))]) as [N, N, N];
}

/** A face turned a quarter turn clockwise (camera order). */
const turned = <T>(f: readonly T[]): T[] => [6, 3, 0, 7, 4, 1, 8, 5, 2].map((i) => f[i]!);
/** Left and right swapped (camera order). */
const mirroredGrid = <T>(f: readonly T[]): T[] => [2, 1, 0, 5, 4, 3, 8, 7, 6].map((i) => f[i]!);

function placeSamples(input: TwoCornerInput, mirrored: boolean, view: number[]): (Lab | null)[] {
  const pick = (c: CornerReading) => (mirrored ? c.flipped : c.normal);
  const first = pick(input.corners[0]);
  const second = pick(input.corners[1]);
  const all: (Lab | null)[] = new Array<Lab | null>(54).fill(null);
  for (let pos = 0; pos < 27; pos++) {
    all[pos] = first[pos] ?? null;
    all[view[pos]!] = second[pos] ?? null;
  }
  return all;
}

/** Puts extra face pictures in place of what the corners showed for that face (face-on is clearer). */
function addExtras(all: (Lab | null)[], extras: readonly ExtraReading[], mirrored: boolean) {
  for (const extra of extras) {
    const base = FACES.indexOf(extra.face) * 9;
    const before = all.slice(base, base + 9);
    // Which way the face was turned when shown: the turn that best matches the corners' reading.
    let grid = mirrored ? mirroredGrid(extra.samples) : [...extra.samples];
    let best = grid;
    let bestCost = Infinity;
    for (let k = 0; k < 4; k++, grid = turned(grid)) {
      let cost = 0;
      grid.forEach((c, i) => {
        const b = before[i];
        if (c && b && i !== 4) cost += colorDistance(c, b);
      });
      if (cost < bestCost) {
        bestCost = cost;
        best = grid;
      }
    }
    // The center stays as the corners read it: a ring around a logo beats a face-on middle.
    best.forEach((c, i) => {
      if (c && i !== 4) all[base + i] = c;
    });
  }
}

/** True if these center colors (face -> color's home face) could be a real cube held some way. */
function centersPossible(centerColor: Record<Face, Face>): boolean {
  return ORIENTATIONS.some((o) => {
    if (o.up !== centerColor.U || o.front !== centerColor.F) return false;
    const held = facelets(applyMoves(solvedState(), o.rotation));
    return FACES.every((f) => held[CENTER_STICKERS[f]] === centerColor[f]);
  });
}

interface Answer {
  cost: number;
  state: CubeState;
  cubie: CubieState;
  groupOfFace: number[];
  mirrored: boolean;
  possible: boolean;
}

export function assembleTwoCorners(input: TwoCornerInput): TwoCornerResult {
  const mirrorOptions = input.mirrored === "unknown" ? [false, true] : [input.mirrored];
  const answers: Answer[] = [];
  let groups: Lab[] | null = null;

  for (const mirrored of mirrorOptions) {
    for (const view of SECOND_VIEWS) {
      const all = placeSamples(input, mirrored, view);
      addExtras(all, input.extras ?? [], mirrored);
      // Sort the non-center stickers into 6 groups of 8. The colors are the same set
      // whichever way we place them, so this only needs doing once per flip setting.
      if (!groups || mirrorOptions.length > 1 || (input.extras?.length ?? 0) > 0) {
        const samples = all.map((c, i) => (IS_CENTER.has(i) ? null : c));
        const seen = samples.filter((s) => s !== null).length;
        const sizes = [8, 8, 8, 8, 8, 8];
        for (let g = 0, extra = 48 - seen; extra > 0; g = (g + 1) % 6, extra--) sizes[g]!--;
        groups = balancedClusters({ samples, fixed: [], sizes }).centers;
      }
      const centers = groups;
      // Match the six centers to the six groups, all at once.
      const table = CENTERS.map((pos) =>
        centers.map((g) => {
          const c = all[pos];
          return c ? colorDistance(c, g) : 0;
        }),
      );
      const groupOfFace = assign(table);
      const centerCost = CENTERS.reduce(
        (sum, pos, f) => sum + fitCost(all[pos] ?? null, centers[groupOfFace[f]!]!),
        0,
      );
      const costs = all.map((c, pos) =>
        IS_CENTER.has(pos)
          ? FACES.map(() => 0)
          : FACES.map((_, f) => fitCost(c, centers[groupOfFace[f]!]!)),
      );
      const fit = bestValidCube(costs);
      let possible = true;
      if (input.knownColors && mirrorOptions.length > 1) {
        // Name the groups with the usual colors (best match overall), then check the centers
        // sit the way a real cube's do. A flipped picture gives a mirror-image arrangement.
        const known = input.knownColors;
        const naming = assign(centers.map((g) => FACES.map((f) => colorDistance(g, known[f]))));
        const centerColor = {} as Record<Face, Face>;
        FACES.forEach((f, i) => (centerColor[f] = FACES[naming[groupOfFace[i]!]!]!));
        possible = centersPossible(centerColor);
      }
      answers.push({
        cost: fit.cost + centerCost,
        state: stickersFromCubie(fit.cubie),
        cubie: fit.cubie,
        groupOfFace,
        mirrored,
        possible,
      });
    }
  }

  // With known colors, a mirror-image arrangement is ruled out (unless nothing else is left).
  const allowed = answers.some((a) => a.possible) ? answers.filter((a) => a.possible) : answers;
  allowed.sort((a, b) => a.cost - b.cost);
  const best = allowed[0];
  if (!best || !groups) return { ok: false, reason: "impossible-colors" };
  const other = allowed.find((a) => a.state.some((v, i) => v !== best.state[i]));
  const runnerUp = other?.cost ?? Infinity;
  const unsure = runnerUp - best.cost < SURE_MARGIN;

  // Which face to show again: the one where the two best answers disagree most.
  let askFace: Face | null = null;
  if (unsure && other) {
    const a = facelets(best.state);
    const b = facelets(other.state);
    const asked = new Set(input.extras?.map((e) => e.face));
    let most = 0;
    for (const f of FACES) {
      if (asked.has(f)) continue;
      const base = FACES.indexOf(f) * 9;
      let differ = 0;
      for (let i = 0; i < 9; i++) if (a[base + i] !== b[base + i]) differ++;
      if (differ > most) {
        most = differ;
        askFace = f;
      }
    }
  }

  const faceColors = {} as Record<Face, Lab>;
  FACES.forEach((f, i) => (faceColors[f] = groups[best.groupOfFace[i]!]!));
  return {
    ok: true,
    state: best.state,
    cubie: best.cubie,
    cost: best.cost,
    runnerUp,
    unsure,
    askFace,
    faceColors,
    mirrored: best.mirrored,
  };
}
