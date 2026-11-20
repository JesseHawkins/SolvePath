/**
 * Corner views: a cube held with one corner pointing at the camera shows
 * three whole faces at once (PLAN.md 5.5, two-corner scan).
 *
 * The picture of a cube corner is a hexagon. We describe it with 7 points:
 * the near corner C in the middle, then the 6 rim corners clockwise from
 * the top. In the standard "Y" view, three edges leave C: up-left, up-right,
 * and straight down. The top face sits between the two upper edges, and the
 * two side faces below. Upside down ("inverted Y") works too: we just read
 * the points the other way round.
 *
 * Each face is flat, so a perspective map (homography) from a unit square to
 * its four corners places every sticker exactly, even close to the camera
 * where the far corners look smaller.
 */
import { chroma, colorDistance, medianLab, type Lab } from "./color";
import { MARK_OFFSETS, readMark } from "./mark";
import { labAt, type LabImage } from "./image";

export interface Point {
  x: number;
  y: number;
}

/** 7 points: C, then the rim at 90, 30, -30, -90, -150, and 150 degrees (clockwise from the top). */
export type CornerPoints = readonly Point[];

/**
 * The three faces of a Y view, in the order we read them (top, lower right,
 * lower left), each as the points at its corners: [first sticker's corner,
 * third sticker's corner, seventh sticker's corner, ninth sticker's corner].
 *
 * With the cube held so the top face is U, the lower left F, and the lower
 * right R (corner UFR toward the camera), sticker 0..8 of each quad is
 * exactly facelet 0..8 of U, R, and F (Kociemba order).
 */
export const FACE_QUADS: readonly (readonly [number, number, number, number])[] = [
  [1, 2, 6, 0], // U: back-left, back-right, front-left, C
  [0, 2, 4, 3], // R: C, back-top, front-bottom, back-bottom
  [6, 0, 5, 4], // F: left-top, C, left-bottom, C-bottom
];

/** Reading an upside-down view: each rim point swaps with the one opposite it. */
const INVERT = [0, 4, 5, 6, 1, 2, 3];
/** Reading a flipped picture: left and right swap. */
const MIRROR = [0, 1, 6, 5, 4, 3, 2];

/** The points as a standard Y view (undoing an upside-down view and a flipped picture). */
export function asStandard(points: CornerPoints, inverted: boolean, mirrored: boolean): Point[] {
  let p = [...points];
  if (mirrored) p = MIRROR.map((i) => p[i]!);
  if (inverted) p = INVERT.map((i) => p[i]!);
  return p;
}

/** Maps the unit square (u right, v down) onto a quad. */
export type QuadMap = (u: number, v: number) => Point;

/** The perspective map from the unit square to a quad (Heckbert's square-to-quad). */
export function quadMap(p00: Point, p02: Point, p20: Point, p22: Point): QuadMap {
  const sx = p00.x - p02.x + p22.x - p20.x;
  const sy = p00.y - p02.y + p22.y - p20.y;
  const dx1 = p02.x - p22.x;
  const dx2 = p20.x - p22.x;
  const dy1 = p02.y - p22.y;
  const dy2 = p20.y - p22.y;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / den;
  const h = (dx1 * sy - sx * dy1) / den;
  const a = p02.x - p00.x + g * p02.x;
  const b = p20.x - p00.x + h * p20.x;
  const d = p02.y - p00.y + g * p02.y;
  const e = p20.y - p00.y + h * p20.y;
  return (u, v) => {
    const w = g * u + h * v + 1;
    return { x: (a * u + b * v + p00.x) / w, y: (d * u + e * v + p00.y) / w };
  };
}

/** The three face maps of a standard Y view. */
export function faceMaps(points: CornerPoints): QuadMap[] {
  return FACE_QUADS.map(([a, b, c, d]) => quadMap(points[a]!, points[b]!, points[c]!, points[d]!));
}

/**
 * The guide drawn on screen for a corner view, as a share of the picture's
 * short side. Taken from real photos of a held cube: the near edges are
 * about the same length, and the far corners look about 15% closer in
 * (perspective).
 */
export const CORNER_EDGE_SHARE = 0.43;
const PERSPECTIVE = 0.85;

export function cornerTemplate(width: number, height: number): Point[] {
  const r = Math.min(width, height) * CORNER_EDGE_SHARE;
  const dir = (deg: number) => ({
    x: Math.cos((deg * Math.PI) / 180),
    y: -Math.sin((deg * Math.PI) / 180),
  });
  // Y view: edges up-left (150), up-right (30), down (270). Far corners pulled in.
  const near = [150, 30, 270].map(dir);
  const [l, rt, dn] = near as [Point, Point, Point];
  const offsets: Point[] = [
    { x: 0, y: 0 },
    { x: PERSPECTIVE * (l.x + rt.x), y: PERSPECTIVE * (l.y + rt.y) }, // 90: far top
    rt, // 30
    { x: PERSPECTIVE * (rt.x + dn.x), y: PERSPECTIVE * (rt.y + dn.y) }, // -30: far right
    dn, // -90
    { x: PERSPECTIVE * (l.x + dn.x), y: PERSPECTIVE * (l.y + dn.y) }, // -150: far left
    l, // 150
  ];
  // Center the drawing's height in the picture.
  const top = Math.min(...offsets.map((o) => o.y));
  const bottom = Math.max(...offsets.map((o) => o.y));
  const cx = width / 2;
  const cy = height / 2 - (r * (top + bottom)) / 2;
  return offsets.map((o) => ({ x: cx + r * o.x, y: cy + r * o.y }));
}

/** How far apart two sets of points are, as a share of the near-edge length. */
export function pointError(a: CornerPoints, b: CornerPoints): number {
  const size = Math.hypot(b[2]!.x - b[0]!.x, b[2]!.y - b[0]!.y);
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += Math.hypot(a[i]!.x - b[i]!.x, a[i]!.y - b[i]!.y);
  return sum / 7 / size;
}

// --- Scoring a set of points: does it look like a cube corner? ---

const tmp: Lab = [0, 0, 0];
/** Inner part of a sticker, in face units around the sticker's middle. */
const INSIDE = [-0.08, -0.027, 0.027, 0.08];
const OUTSIDE = [0.04, 0.08];
const SEAM = [-0.02, 0, 0.02];
const ALONG = [-0.08, 0, 0.08];
const SPREAD_WEIGHT = 2;

interface CornerScore {
  score: number;
  /** Mean color of each of the 27 stickers (U, R, F; 9 each). */
  cells: Lab[];
  spread: number[];
}

const cellMiddle = (i: number) => (i + 0.5) / 3;

/** Scores 7 points read as a standard Y view. Null if any part is off the picture. */
export function scoreCorner(image: LabImage, points: CornerPoints): CornerScore | null {
  const maps = faceMaps(points);
  const read = (map: QuadMap, u: number, v: number) => {
    const p = map(u, v);
    return labAt(image, p.x, p.y, tmp);
  };
  const cells: Lab[] = [];
  const spread: number[] = [];
  for (const map of maps) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        let sL = 0,
          sa = 0,
          sb = 0,
          qL = 0,
          qa = 0,
          qb = 0,
          n = 0;
        for (const du of INSIDE) {
          for (const dv of INSIDE) {
            if (!read(map, cellMiddle(c) + du, cellMiddle(r) + dv)) return null;
            sL += tmp[0];
            sa += tmp[1];
            sb += tmp[2];
            qL += tmp[0] ** 2;
            qa += tmp[1] ** 2;
            qb += tmp[2] ** 2;
            n++;
          }
        }
        const mean: Lab = [sL / n, sa / n, sb / n];
        cells.push(mean);
        const v =
          0.25 * (qL / n - mean[0] ** 2) + (qa / n - mean[1] ** 2) + (qb / n - mean[2] ** 2);
        spread.push(Math.sqrt(Math.max(0, v)));
      }
    }
  }

  // Edges between stickers on the same face: a color change, or a seam that looks different.
  let inner = 0;
  let count = 0;
  maps.forEach((map, f) => {
    for (let k = 1; k <= 2; k++) {
      for (let j = 0; j < 3; j++) {
        for (const vertical of [true, false]) {
          const a = cells[f * 9 + (vertical ? j * 3 + k - 1 : (k - 1) * 3 + j)]!;
          const b = cells[f * 9 + (vertical ? j * 3 + k : k * 3 + j)]!;
          let seam = 0;
          for (const t of ALONG) {
            let most = 0;
            for (const o of SEAM) {
              const ok = vertical
                ? read(map, k / 3 + o, cellMiddle(j) + t)
                : read(map, cellMiddle(j) + t, k / 3 + o);
              if (!ok) return;
              const mid: Lab = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
              most = Math.max(most, colorDistance(tmp, mid));
            }
            seam += most;
          }
          inner += Math.max(colorDistance(a, b), (0.6 * seam) / ALONG.length);
          count++;
        }
      }
    }
  });
  // Across the three edges that meet at C, touching stickers belong to the same piece,
  // and a piece never has two stickers of the same color.
  const across: [number, number][] = [];
  for (let i = 0; i < 3; i++) {
    across.push([0 * 9 + i * 3 + 2, 9 + 2 - i]); // U right column / R top row
    across.push([0 * 9 + 6 + i, 18 + i]); // U bottom row / F top row
    across.push([9 + i * 3, 18 + i * 3 + 2]); // R left column / F right column
  }
  for (const [p, q] of across) {
    inner += colorDistance(cells[p]!, cells[q]!);
    count++;
  }
  inner /= count;

  // The rim of the hexagon: rim stickers against what's just outside.
  let outer = 0;
  let rimCount = 0;
  const rim: [number, "top" | "left" | "right" | "bottom"][] = [
    [0, "top"],
    [0, "left"],
    [1, "right"],
    [1, "bottom"],
    [2, "left"],
    [2, "bottom"],
  ];
  for (const [f, side] of rim) {
    const map = maps[f]!;
    for (let j = 0; j < 3; j++) {
      const r = side === "top" ? 0 : side === "bottom" ? 2 : j;
      const c = side === "left" ? 0 : side === "right" ? 2 : j;
      const cell = cells[f * 9 + r * 3 + c]!;
      for (const d of OUTSIDE) {
        const u = side === "left" ? -d : side === "right" ? 1 + d : cellMiddle(j);
        const v = side === "top" ? -d : side === "bottom" ? 1 + d : cellMiddle(j);
        if (!read(map, u, v)) return null;
        outer += colorDistance(cell, tmp) + 0.25 * Math.max(0, cell[0] - tmp[0]);
        rimCount++;
      }
    }
  }
  outer /= rimCount;

  // Stickers should be one flat color. Center caps are round with a logo, so they don't count,
  // and the two least even stickers are ignored (a fingertip, a glint).
  const even = spread.filter((_, i) => i % 9 !== 4).sort((a, b) => a - b);
  const evenness = even.slice(0, even.length - 2).reduce((a, b) => a + b, 0) / (even.length - 2);

  return { score: inner + outer - SPREAD_WEIGHT * evenness, cells, spread };
}

export interface CornerFit {
  /** The 7 points as found in the picture. */
  points: Point[];
  /** True if the cube was seen upside down (an inverted Y). */
  inverted: boolean;
  score: number;
}

export interface CornerFitOptions {
  /** Where we expect the corner (the guide), as a Y view. */
  template: CornerPoints;
  /** Last frame's answer, a good place to start. */
  previous?: CornerFit | null;
}

const transform = (points: Point[], f: (p: Point) => Point) => points.map(f);

/** Nudges 7 points to the best-scoring nearby spot (pattern search with shrinking steps). */
function refineCorner(image: LabImage, start: Point[], size: number, inverted: boolean) {
  const score = (pts: Point[]) =>
    scoreCorner(image, asStandard(pts, inverted, false))?.score ?? -Infinity;
  let best = start;
  let bestScore = score(best);
  let step = size * 0.08;
  for (let round = 0; round < 5; round++) {
    let improved = true;
    let guard = 0;
    while (improved && guard++ < 6) {
      improved = false;
      const c = best[0]!;
      const tries: Point[][] = [];
      // The whole shape: move, grow, shrink, turn.
      for (const [dx, dy] of [
        [step, 0],
        [-step, 0],
        [0, step],
        [0, -step],
      ] as const) {
        tries.push(transform(best, (p) => ({ x: p.x + dx, y: p.y + dy })));
      }
      for (const s of [1 + step / size, 1 - step / size]) {
        tries.push(
          transform(best, (p) => ({ x: c.x + (p.x - c.x) * s, y: c.y + (p.y - c.y) * s })),
        );
      }
      for (const a of [step / size, -step / size]) {
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        tries.push(
          transform(best, (p) => ({
            x: c.x + (p.x - c.x) * cos - (p.y - c.y) * sin,
            y: c.y + (p.x - c.x) * sin + (p.y - c.y) * cos,
          })),
        );
      }
      // Each point on its own.
      for (let i = 0; i < 7; i++) {
        for (const [dx, dy] of [
          [step, 0],
          [-step, 0],
          [0, step],
          [0, -step],
        ] as const) {
          tries.push(best.map((p, k) => (k === i ? { x: p.x + dx, y: p.y + dy } : p)));
        }
      }
      for (const t of tries) {
        const s = score(t);
        if (s > bestScore) {
          best = t;
          bestScore = s;
          improved = true;
        }
      }
    }
    step /= 2;
  }
  return { points: best, score: bestScore };
}

/**
 * The same corner seen upside down: the shape turned half a turn around C,
 * with the points renamed so they still go clockwise from the top. Turns a
 * Y view's points into an inverted Y's, and back.
 */
export function upsideDown(points: CornerPoints): Point[] {
  const c = points[0]!;
  return INVERT.map((i) => ({ x: 2 * c.x - points[i]!.x, y: 2 * c.y - points[i]!.y }));
}

/**
 * A fit scoring at least this looks like a cube corner. Measured on real
 * photos: corner views score about 0.4, edge views 0.29 to 0.35, a face held
 * straight on 0.22 to 0.26.
 */
export const CORNER_FOUND = 0.36;

/** The whole shape moved, resized, and turned around C. */
function placed(
  points: readonly Point[],
  dx: number,
  dy: number,
  scale: number,
  turn: number,
): Point[] {
  const c = points[0]!;
  const cos = Math.cos(turn) * scale;
  const sin = Math.sin(turn) * scale;
  return points.map((p) => ({
    x: c.x + dx + (p.x - c.x) * cos - (p.y - c.y) * sin,
    y: c.y + dy + (p.x - c.x) * sin + (p.y - c.y) * cos,
  }));
}

/** How far around the guide we look: a share of the edge length, size, and turn (radians). */
const SHIFTS = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3];
const SCALES = [0.8, 0.9, 1, 1.1, 1.2];
const TURNS = [-0.2, 0, 0.2];
/** How many of the best rough spots get the careful search. */
const KEEP = 5;

/**
 * Finds the cube corner near the guide. First a rough look at many spots
 * around it (moved, bigger, smaller, turned; upright and upside down), then
 * a careful search from the few best, and from last frame's answer.
 */
export function fitCorner(image: LabImage, options: CornerFitOptions): CornerFit | null {
  const t = [...options.template];
  const size = Math.hypot(t[2]!.x - t[0]!.x, t[2]!.y - t[0]!.y);
  // Following a cube we already found: a careful search from last frame's answer is enough.
  const previous = options.previous;
  if (previous) {
    const fit = refineCorner(image, previous.points, size, previous.inverted);
    if (fit.score >= CORNER_FOUND)
      return { points: fit.points, inverted: previous.inverted, score: fit.score };
  }
  const rough: { points: Point[]; inverted: boolean; score: number }[] = [];
  for (const inverted of [false, true]) {
    const base = inverted ? upsideDown(t) : t;
    for (const dx of SHIFTS) {
      for (const dy of SHIFTS) {
        for (const scale of SCALES) {
          for (const turn of TURNS) {
            const points = placed(base, dx * size, dy * size, scale, turn);
            const score = scoreCorner(image, asStandard(points, inverted, false))?.score;
            if (score !== undefined) rough.push({ points, inverted, score });
          }
        }
      }
    }
  }
  rough.sort((a, b) => b.score - a.score);
  const starts: { points: Point[]; inverted: boolean }[] = rough.slice(0, KEEP);
  if (options.previous)
    starts.push({ points: options.previous.points, inverted: options.previous.inverted });
  let best: CornerFit | null = null;
  for (const s of starts) {
    const fit = refineCorner(image, s.points, size, s.inverted);
    if (Number.isFinite(fit.score) && (!best || fit.score > best.score)) {
      best = { points: fit.points, inverted: s.inverted, score: fit.score };
    }
  }
  return best;
}

/** One sticker read from a corner view. */
export interface CornerSample {
  color: Lab;
  glare: number;
  /** Marking mode: the share of the sticker that's another color (a dot), if asked for. */
  mark?: number;
}

/**
 * Reads the 27 stickers of a corner view, as facelets 0..8 of U, R, and F
 * of a cube held with corner UFR toward the camera. Center caps are read
 * on a ring around the middle, which misses a logo.
 */
export function sampleCorner(
  image: LabImage,
  fit: CornerFit,
  mirrored: boolean,
  withMarks = false,
): CornerSample[] {
  const maps = faceMaps(asStandard(fit.points, fit.inverted, mirrored));
  const out: CornerSample[] = [];
  for (const map of maps) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const pixels: Lab[] = [];
        const at = (u: number, v: number) => {
          const p = map(u, v);
          if (labAt(image, p.x, p.y, tmp)) pixels.push([tmp[0], tmp[1], tmp[2]]);
        };
        if (r === 1 && c === 1) {
          // Center cap: a ring between the logo and the cap's edge.
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * 2 * Math.PI;
            at(0.5 + 0.11 * Math.cos(a), 0.5 + 0.11 * Math.sin(a));
          }
        } else {
          for (const du of [-0.08, -0.05, -0.017, 0.017, 0.05, 0.08]) {
            for (const dv of [-0.08, -0.05, -0.017, 0.017, 0.05, 0.08]) {
              at(cellMiddle(c) + du, cellMiddle(r) + dv);
            }
          }
        }
        if (pixels.length === 0) {
          out.push({ color: [0, 0, 0], glare: 1 });
          continue;
        }
        const middle = medianLab(pixels);
        const kept = pixels.filter(
          (p) => !(p[0] > middle[0] + 0.12 && chroma(p) < Math.max(0.03, chroma(middle) * 0.5)),
        );
        const sample: CornerSample = {
          color: kept.length > 0 ? medianLab(kept) : middle,
          glare: 1 - kept.length / pixels.length,
        };
        if (withMarks && !(r === 1 && c === 1)) {
          pixels.length = 0;
          for (const du of MARK_OFFSETS) {
            for (const dv of MARK_OFFSETS) at(cellMiddle(c) + du / 3, cellMiddle(r) + dv / 3);
          }
          const mark = readMark(pixels);
          if (mark) {
            sample.mark = mark.share;
            if (mark.marked) sample.color = mark.color;
          }
        }
        out.push(sample);
      }
    }
  }
  return out;
}
