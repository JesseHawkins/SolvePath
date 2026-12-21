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
  EDGE_STICKERS,
  FACES,
  facelets,
  ORIENTATIONS,
  solvedState,
  stickersFromCubie,
  type CubeState,
  type CubieState,
  type Face,
} from "@solvepath/cube-core";
import { balancedClusters, otherClusters, type ClusterInput } from "./cluster";
import { colorDistance, type Lab } from "./color";
import { assign } from "./hungarian";
import { MARK_MAX_SHARE, MARK_MIN_SHARE } from "./mark";
import { bestValidCube, poppedCube, type PieceFit, type Popped, type StickerCosts } from "./pieces";

/** Stickers read from one picture (null = couldn't read it, like shine). */
export type Reading = readonly (Lab | null)[];

/** A corner picture read both ways: as the camera gave it, and as if flipped left to right. */
export interface CornerReading {
  normal: Reading;
  flipped: Reading;
  /** Marking mode: each sticker's dot share (mark.ts), read both ways, if looked for. */
  normalMarks?: readonly (number | null)[];
  flippedMarks?: readonly (number | null)[];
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
  /**
   * Marking mode (PLAN.md 5.8): the color whose stickers have dots on them. Dotted
   * stickers near it get it, plain ones near it get the color it gets mixed up with.
   */
  markedColor?: Lab | null;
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
      /**
       * True if we're not sure: the best answer isn't clearly better than the
       * next one, or some stickers fit no color well (a finger, a shadow).
       */
      unsure: boolean;
      /** If unsure: the face to show in one more picture. */
      askFace: Face | null;
      /** Positions (0..53) given a color clearly farther away than another one. */
      doubtful: number[];
      faceColors: Record<Face, Lab>;
      mirrored: boolean;
      /** Not null if the cube looks popped (a corner twisted, an edge flipped, pieces swapped). */
      popped: Popped | null;
      /** What we read at each position (null: couldn't read it), for tap-to-fix. */
      samples: (Lab | null)[];
      /** How badly each position's reading fits each face's color, for tap-to-fix. */
      costs: number[][];
      /**
       * For colors we don't know yet with an unknown flip: the best answer the other way
       * round (a mirror image). Only the user can say which is real ("which color was on
       * your right?"). Null when the colors settled it.
       */
      mirrorAnswer: MirrorAnswer | null;
      /**
       * With an unknown flip: the best answer the other way round, even when the known
       * colors ruled it out. For a cube whose colors aren't the known ones (a new cube),
       * the known colors can't really settle the flip, so the app asks with this.
       */
      flipped: MirrorAnswer | null;
    }
  | { ok: false; reason: "impossible-colors" };

export type ScanAnswer = Extract<TwoCornerResult, { ok: true }>;

/** The other way round, for a new color set (see `mirrorAnswer`). */
export interface MirrorAnswer {
  state: CubeState;
  cubie: CubieState;
  faceColors: Record<Face, Lab>;
  mirrored: boolean;
  samples: (Lab | null)[];
  costs: number[][];
}

/** How much better the best answer must be to count as sure. */
export const SURE_MARGIN = 10;
/**
 * A sticker is doubtful when the color it was given is this much farther
 * away than its nearest color. Measured on the owner's scans: a good scan's
 * stickers are at most 0.02 farther, a scan with fingers and glare had ten
 * at 0.05 to 0.30.
 */
export const DOUBT_MARGIN = 0.04;
/** Ask for an extra side when at least this many squares are doubtful (or the answer is close). */
export const EXTRA_DOUBTS = 2;

const NOISE = 0.03;
const CAP = 16;
/** What a sure dot (or a sure missing dot) costs the wrong color: as much as a wrong color. */
const MARK_COST = CAP;
/** Dot shares from here up to MARK_MIN_SHARE go from "no dot" to "dot" (mark.ts). */
const MARK_FLOOR = 0.04;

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
 * The color of every face's center, for a cube held so the first picture's
 * corner is UFR. `centers` are the first picture's three center colors (top,
 * lower right, lower left). We find which of the 24 ways of holding a
 * standard cube fits them best. A real cube's colors always go round a
 * corner the same way, so even if one center is hard to read (red and orange
 * look alike, a dark top), the other two settle it.
 *
 * `known` is each standard face's usual color; `names` its color name.
 */
export function heldColors<N>(
  centers: readonly [Lab, Lab, Lab],
  known: Readonly<Record<Face, Lab>>,
  names: Readonly<Record<Face, N>>,
): Record<Face, N> {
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
  return Object.fromEntries(FACES.map((f) => [f, names[centerFace(held, f)]])) as Record<Face, N>;
}

/**
 * The colors to show in the guide for the second picture, as [top, lower
 * right, lower left] (the order the corner faces are read in): the opposite
 * corner, turned so the face opposite the first top is on top.
 */
export function secondCornerColors<N>(
  centers: readonly [Lab, Lab, Lab],
  known: Readonly<Record<Face, Lab>>,
  names: Readonly<Record<Face, N>>,
): [N, N, N] {
  const colors = heldColors(centers, known, names);
  const view = SECOND_VIEWS.find((v) => centerFace(v, "U") === "D")!;
  return (["U", "R", "F"] as const).map((spot) => colors[centerFace(view, spot)]) as [N, N, N];
}

/**
 * For each face, the face whose side is at the top when you look straight
 * at it the way its stickers are numbered (sticker 0 top left, row by row).
 * Worked out from the cube model: the top-middle sticker's edge piece.
 */
export const TOP_NEIGHBOR: Readonly<Record<Face, Face>> = Object.fromEntries(
  FACES.map((f, i) => {
    const topMiddle = i * 9 + 1;
    const edge = EDGE_STICKERS.find((e) => e.includes(topMiddle))!;
    const other = edge.find((p) => p !== topMiddle)!;
    return [f, FACES[Math.floor(other / 9)]!];
  }),
) as Record<Face, Face>;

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
  centers: Lab[];
  /** The readings placed on the cube. */
  all: (Lab | null)[];
  costs: number[][];
  mirrored: boolean;
  possible: boolean;
}

export function assembleTwoCorners(input: TwoCornerInput): TwoCornerResult {
  const mirrorOptions = input.mirrored === "unknown" ? [false, true] : [input.mirrored];
  const placements: Placement[] = [];
  // Dot shares go through the same placing as the colors (carried as the first number).
  const hasMarks = input.corners.every((c) => c.normalMarks && c.flippedMarks);
  const asLab = (m: readonly (number | null)[] | undefined): Reading =>
    (m ?? []).map((v) => (v === null ? null : ([v, 0, 0] as Lab)));
  const [c0, c1] = input.corners;
  const markInput: TwoCornerInput = {
    ...input,
    corners: [
      { normal: asLab(c0.normalMarks), flipped: asLab(c0.flippedMarks) },
      { normal: asLab(c1.normalMarks), flipped: asLab(c1.flippedMarks) },
    ],
  };
  for (const mirrored of mirrorOptions) {
    for (const view of SECOND_VIEWS) {
      const all = placeSamples(input, mirrored, view);
      addExtras(all, input.extras ?? [], mirrored);
      const marks = hasMarks
        ? placeSamples(markInput, mirrored, view).map((m) => (m ? m[0] : null))
        : null;
      placements.push({ all, mirrored, marks });
    }
  }
  return solve(
    placements,
    input.knownColors ?? null,
    mirrorOptions.length > 1,
    [...(input.extras ?? []).map((e) => e.face)],
    input.markedColor ?? null,
  );
}

/** Six faces, each shown straight on with its top neighbor (TOP_NEIGHBOR) at the top. */
export interface SixFacesInput {
  faces: Readonly<Record<Face, Reading>>;
  mirrored: boolean | "unknown";
  knownColors?: Readonly<Record<Face, Lab>> | null;
}

/**
 * Puts a cube together from six faces shown straight on (the low-light way:
 * each face toward the screen gets its light). Each face was held the way
 * we asked, so its stickers go straight into place.
 */
export function assembleSixFaces(input: SixFacesInput): TwoCornerResult {
  const mirrorOptions = input.mirrored === "unknown" ? [false, true] : [input.mirrored];
  const placements = mirrorOptions.map((mirrored) => ({
    all: FACES.flatMap((f) => (mirrored ? mirroredGrid(input.faces[f]) : [...input.faces[f]])),
    mirrored,
  }));
  return solve(placements, input.knownColors ?? null, mirrorOptions.length > 1, [...FACES]);
}

/** One way the readings could sit on the cube. */
interface Placement {
  all: (Lab | null)[];
  mirrored: boolean;
  /** Marking mode: each position's dot share, if looked for. */
  marks?: (number | null)[] | null;
}

/** The most likely real cube over all the ways the readings could sit on it. */
function solve(
  placements: readonly Placement[],
  knownColors: Readonly<Record<Face, Lab>> | null,
  mirrorUnknown: boolean,
  asked: readonly Face[],
  markedColor: Lab | null = null,
): TwoCornerResult {
  const answers: Answer[] = [];
  const addAnswers = ({ all, mirrored, marks }: Placement, group: (i: ClusterInput) => Lab[][]) => {
    // Sort the non-center stickers into 6 groups of 8 (fewer if some couldn't be read).
    const samples = all.map((c, i) => (IS_CENTER.has(i) ? null : c));
    const seen = samples.filter((c) => c !== null).length;
    const sizes = [8, 8, 8, 8, 8, 8];
    for (let g = 0, extra = 48 - seen; extra > 0; g = (g + 1) % 6, extra--) sizes[g]!--;
    for (const groups of group({ samples, fixed: [], sizes })) {
      // Match the six centers to the six groups, all at once.
      const table = CENTERS.map((pos) =>
        groups.map((g) => {
          const c = all[pos];
          return c ? colorDistance(c, g) : 0;
        }),
      );
      const groupOfFace = assign(table);
      const centerCost = CENTERS.reduce(
        (sum, pos, f) => sum + fitCost(all[pos] ?? null, groups[groupOfFace[f]!]!),
        0,
      );
      let costs = all.map((c, pos) =>
        IS_CENTER.has(pos)
          ? FACES.map(() => 0)
          : FACES.map((_, f) => fitCost(c, groups[groupOfFace[f]!]!)),
      );
      let fit: PieceFit;
      if (markedColor && marks) {
        ({ costs, fit } = withMarks(costs, marks, groups, groupOfFace, markedColor));
      } else fit = bestValidCube(costs);
      let possible = true;
      if (knownColors && mirrorUnknown) {
        // Name the groups with the usual colors (best match overall), then check the centers
        // sit the way a real cube's do. A flipped picture gives a mirror-image arrangement.
        const naming = assign(
          groups.map((g) => FACES.map((f) => colorDistance(g, knownColors[f]))),
        );
        const centerColor = {} as Record<Face, Face>;
        FACES.forEach((f, i) => (centerColor[f] = FACES[naming[groupOfFace[i]!]!]!));
        possible = centersPossible(centerColor);
      }
      answers.push({
        cost: fit.cost + centerCost,
        state: stickersFromCubie(fit.cubie),
        cubie: fit.cubie,
        groupOfFace,
        centers: groups,
        all,
        costs,
        mirrored,
        possible,
      });
    }
  };

  // The best answer so far, and the best one with a different cube.
  const ranked = () => {
    // With known colors, a mirror-image arrangement is ruled out (unless nothing else is left).
    const allowed = answers.some((a) => a.possible) ? answers.filter((a) => a.possible) : answers;
    allowed.sort((a, b) => a.cost - b.cost);
    const best = allowed[0];
    if (!best) return null;
    const other = allowed.find((a) => a.state.some((v, i) => v !== best.state[i]));
    const close = (other?.cost ?? Infinity) - best.cost < SURE_MARGIN;
    const doubtful = doubtfulStickers(best.all, colorsOf(best), best.state);
    // One doubtful square alone doesn't call for another picture (it's outlined on the
    // review, one tap to fix): it was often right already.
    return {
      allowed,
      best,
      other,
      close,
      doubtful,
      unsure: close || doubtful.length >= EXTRA_DOUBTS,
    };
  };
  for (const p of placements) addAnswers(p, (input) => [balancedClusters(input).centers]);
  let rank = ranked();
  if (rank?.unsure) {
    // Maybe the colors were grouped wrong (two look-alike colors do that): try other ways to
    // group them. The cube that fits best overall wins.
    for (const p of placements)
      addAnswers(p, (input) => otherClusters(input).map((c) => c.centers));
    rank = ranked();
  }
  if (!rank) return { ok: false, reason: "impossible-colors" };
  const { allowed, best, other, close, doubtful, unsure } = rank;
  const runnerUp = other?.cost ?? Infinity;

  const faceColors = colorsOf(best);
  const labels = facelets(best.state);

  // Which face to show again: where the two best answers disagree most, or else
  // the one with the most doubtful stickers. Never one we already asked for.
  const score = (f: Face) => {
    const base = FACES.indexOf(f) * 9;
    let n = doubtful.filter((p) => p >= base && p < base + 9).length;
    if (close && other) {
      const b = facelets(other.state);
      for (let i = 0; i < 9; i++) if (labels[base + i] !== b[base + i]) n += 10;
    }
    return n;
  };
  let askFace: Face | null = null;
  if (unsure) {
    let most = 0;
    for (const f of FACES) {
      if (asked.includes(f)) continue;
      const n = score(f);
      if (n > most) {
        most = n;
        askFace = f;
      }
    }
  }

  // An unknown flip that the colors can't settle (a new color set, two-corner scan): the
  // mirror image fits about as well, and only the user can say which is real.
  const asMirror = (a: Answer): MirrorAnswer => ({
    state: a.state,
    cubie: a.cubie,
    faceColors: colorsOf(a),
    mirrored: a.mirrored,
    samples: a.all,
    costs: a.costs,
  });
  let mirrorAnswer: MirrorAnswer | null = null;
  let flipped: MirrorAnswer | null = null;
  if (mirrorUnknown) {
    const other = allowed.find((a) => a.mirrored !== best.mirrored);
    if (other && other.cost - best.cost < SURE_MARGIN) mirrorAnswer = asMirror(other);
    const any = [...answers]
      .sort((a, b) => a.cost - b.cost)
      .find((a) => a.mirrored !== best.mirrored);
    if (any) flipped = asMirror(any);
  }

  return {
    ok: true,
    state: best.state,
    cubie: best.cubie,
    cost: best.cost,
    runnerUp,
    unsure,
    askFace,
    doubtful,
    faceColors,
    mirrored: best.mirrored,
    popped: poppedCube(best.costs, { cubie: best.cubie, cost: best.cost - centerCostOf(best) }),
    samples: best.all,
    costs: best.costs,
    mirrorAnswer,
    flipped,
  };
}

/**
 * Marking mode: the two colors closest to the marked one are the look-alike pair. Among
 * stickers that could be either, a dot says "the marked one" and no dot "the other one",
 * and the rule of nine of each color settles any dot we half-saw. Which of the pair has
 * the dots can't be told from colors this alike, so we try both: the wrong one makes an
 * impossible cube (the two colors swapped is a mirror image), so it costs more.
 */
function withMarks(
  base: number[][],
  marks: readonly (number | null)[],
  groups: readonly Lab[],
  groupOfFace: readonly number[],
  markedColor: Lab,
): { costs: number[][]; fit: PieceFit } {
  const distance = (f: number) => colorDistance(groups[groupOfFace[f]!]!, markedColor);
  const [a, b] = FACES.map((_, f) => f).sort((x, y) => distance(x) - distance(y)) as [
    number,
    number,
  ];
  let best: { costs: number[][]; fit: PieceFit } | null = null;
  for (const [marked, other] of [
    [a, b],
    [b, a],
  ] as const) {
    const costs = base.map((row, pos) => {
      const share = marks[pos];
      if (IS_CENTER.has(pos) || share === null || share === undefined) return row;
      // Only stickers whose two closest colors are the pair.
      const [first, second] = FACES.map((_, f) => f).sort((x, y) => row[x]! - row[y]!) as [
        number,
        number,
      ];
      const pair = (first === marked && second === other) || (first === other && second === marked);
      if (!pair) return row;
      const dot = Math.min(1, Math.max(0, (share - MARK_FLOOR) / (MARK_MIN_SHARE - MARK_FLOOR)));
      const sure = share > MARK_MAX_SHARE ? 0 : dot;
      const out = [...row];
      out[marked] = out[marked]! + MARK_COST * (1 - sure);
      out[other] = out[other]! + MARK_COST * sure;
      return out;
    });
    const fit = bestValidCube(costs);
    if (!best || fit.cost < best.fit.cost) best = { costs, fit };
  }
  return best!;
}

function colorsOf(answer: Answer): Record<Face, Lab> {
  const faceColors = {} as Record<Face, Lab>;
  FACES.forEach((f, i) => (faceColors[f] = answer.centers[answer.groupOfFace[i]!]!));
  return faceColors;
}

/** The answer's cost without its centers' part (the piece fit's own cost). */
function centerCostOf(answer: Answer): number {
  return CENTERS.reduce(
    (sum, pos, f) =>
      sum + fitCost(answer.all[pos] ?? null, answer.centers[answer.groupOfFace[f]!]!),
    0,
  );
}

/**
 * Doubtful stickers: the cube's rules gave them a color clearly farther away than
 * another one (the colors and the cube disagree: a finger, a shadow, bad light).
 */
function doubtfulStickers(
  samples: readonly (Lab | null)[],
  faceColors: Readonly<Record<Face, Lab>>,
  state: CubeState,
  skip: ReadonlySet<number> = new Set(),
): number[] {
  const labels = facelets(state);
  return samples.flatMap((c, pos) => {
    if (IS_CENTER.has(pos) || !c || skip.has(pos)) return [];
    const given = colorDistance(c, faceColors[labels[pos]!]);
    const nearest = Math.min(...FACES.map((f) => colorDistance(c, faceColors[f])));
    return given - nearest > DOUBT_MARGIN ? [pos] : [];
  });
}

/** A sticker's color, as the user said it is (tap-to-fix): its position and its face's color. */
export type Pins = Readonly<Record<number, Face>>;

/** What pinning a position to a color costs: nothing for that color, a lot for any other. */
const PINNED = 1000;

/**
 * Tap-to-fix: the most likely real cube again, with some stickers set to the colors the user
 * says they are. Everything else may change to keep the cube real (a fixed sticker often
 * fixes its whole piece). Doubtful stickers and the popped check are worked out again.
 */
export function refit(answer: ScanAnswer, pins: Pins): ScanAnswer {
  const costs: StickerCosts = answer.costs.map((row, pos) => {
    const face = pins[pos];
    return face ? FACES.map((f) => (f === face ? 0 : PINNED)) : row;
  });
  const fit = bestValidCube(costs);
  const state = stickersFromCubie(fit.cubie);
  return {
    ...answer,
    state,
    cubie: fit.cubie,
    cost: fit.cost,
    unsure: false,
    askFace: null,
    doubtful: doubtfulStickers(
      answer.samples,
      answer.faceColors,
      state,
      new Set(Object.keys(pins).map(Number)),
    ),
    popped: poppedCube(costs, fit),
    costs: costs.map((row) => [...row]),
  };
}

/**
 * The scan's answer the other way round (the user said the mirror image is the real one).
 * `other` is `mirrorAnswer` unless given (for a new cube: `flipped`).
 */
export function takeMirrorAnswer(
  answer: ScanAnswer,
  other: MirrorAnswer | null = answer.mirrorAnswer,
): ScanAnswer {
  if (!other) return answer;
  const cost = costOf(other.costs, other.cubie);
  return {
    ...answer,
    ...other,
    cost,
    unsure: false,
    askFace: null,
    doubtful: doubtfulStickers(other.samples, other.faceColors, other.state),
    popped: poppedCube(other.costs, { cubie: other.cubie, cost }),
    mirrorAnswer: null,
    flipped: null,
  };
}

/** The cost of a cube's stickers under some sticker costs. */
function costOf(costs: StickerCosts, cubie: CubieState): number {
  const labels = facelets(stickersFromCubie(cubie));
  return labels.reduce((sum, face, pos) => sum + costs[pos]![FACES.indexOf(face)]!, 0);
}

/**
 * The face to show in an extra picture when testing (always asking for one):
 * the one whose readings fit their colors worst.
 */
export function worstFace(
  result: Extract<TwoCornerResult, { ok: true }>,
  asked: readonly Face[],
): Face {
  const counts = FACES.map((f) => {
    const base = FACES.indexOf(f) * 9;
    return asked.includes(f) ? -1 : result.doubtful.filter((p) => p >= base && p < base + 9).length;
  });
  return FACES[counts.indexOf(Math.max(...counts))]!;
}
