/**
 * Marking mode (PLAN.md 5.8): when two colors keep getting mixed up (red and orange
 * under a warm lamp), the user puts a small dot on every sticker of one of them.
 * Here we find the dots.
 *
 * For each sticker we look at a wide patch (most of the sticker), split its pixels
 * into the sticker's own color (the middle of the most pixels) and the rest. A dot is
 * a part that's clearly another color and covers a fair share of the patch. Glare
 * covers a little; a finger or the sticker's edge would cover most or none.
 */
import { FACES, facelets, type Face } from "@solvepath/cube-core";
import { colorDistance, medianLab, type Lab } from "./color";
import type { ScanAnswer } from "./twocorner";

/** How different a pixel must be from the sticker's color to count as dot. */
export const MARK_DIFFERENCE = 0.12;
/** A dot covers at least this share of the patch... */
export const MARK_MIN_SHARE = 0.12;
/** ...and at most this much (more is something in the way, not a dot). */
export const MARK_MAX_SHARE = 0.9;
/** The patch, as a share of the sticker's width (centered). */
export const MARK_PATCH = 0.55;
/** Points across the patch, each way. */
export const MARK_POINTS = 9;

export interface MarkReading {
  /** The sticker's own color (the dot left out). */
  color: Lab;
  /** The share of the patch that's another color (0 to 1). */
  share: number;
  /** True if that looks like a dot. */
  marked: boolean;
}

/** Splits a sticker's pixels into its own color and a dot, if there is one. */
export function readMark(pixels: readonly Lab[]): MarkReading | null {
  if (pixels.length === 0) return null;
  let main = medianLab(pixels);
  // Twice: the first middle can lean toward a big dot.
  for (let round = 0; round < 2; round++) {
    const own = pixels.filter((p) => colorDistance(p, main) <= MARK_DIFFERENCE);
    if (own.length > 0) main = medianLab(own);
  }
  const other = pixels.filter((p) => colorDistance(p, main) > MARK_DIFFERENCE).length;
  const share = other / pixels.length;
  return { color: main, share, marked: isMarked(share) };
}

/** True if a sticker's dot share looks like a dot. */
export const isMarked = (share: number) => share >= MARK_MIN_SHARE && share <= MARK_MAX_SHARE;

/** The offsets to sample across a cell, as shares of the cell's width (-0.5..0.5 is the cell). */
export const MARK_OFFSETS = Array.from(
  { length: MARK_POINTS },
  (_, i) => (i / (MARK_POINTS - 1) - 0.5) * MARK_PATCH,
);

/**
 * The dot to suggest for two look-alike colors: white or black, whichever stands out
 * more from both. White wins a near tie: on a cube with black plastic, a black dot can
 * look like the gaps between stickers.
 */
export function dotFor(a: Lab, b: Lab): "white" | "black" {
  const white: Lab = [1, 0, 0];
  const black: Lab = [0, 0, 0];
  const apart = (d: Lab) => Math.min(colorDistance(d, a), colorDistance(d, b));
  return apart(white) >= apart(black) * 0.8 ? "white" : "black";
}

/** Doubtful squares or fixes between the same two colors, at least this many, count as mixing up. */
export const MIXED_UP_MIN = 2;

/**
 * The two colors (as faces of the scan) a scan mixed up most, if any: from its doubtful
 * squares (each was given one color but looked like another) and the user's fixes (each
 * square's old color and the one picked).
 */
export function mixedUpPair(
  answer: ScanAnswer,
  fixes: readonly { from: Face; to: Face }[] = [],
): [Face, Face] | null {
  const labels = facelets(answer.state);
  const counts = new Map<string, number>();
  const add = (x: Face, y: Face) => {
    if (x === y) return;
    const key = [x, y].sort().join("");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  };
  for (const pos of answer.doubtful) {
    const sample = answer.samples[pos];
    if (!sample) continue;
    const given = labels[pos]!;
    const nearest = FACES.filter((f) => f !== given).sort(
      (x, y) =>
        colorDistance(sample, answer.faceColors[x]) - colorDistance(sample, answer.faceColors[y]),
    )[0]!;
    add(given, nearest);
  }
  for (const fix of fixes) add(fix.from, fix.to);
  let best: [string, number] | null = null;
  for (const entry of counts) if (!best || entry[1] > best[1]) best = entry;
  if (!best || best[1] < MIXED_UP_MIN) return null;
  return [best[0][0] as Face, best[0][1] as Face];
}
