/**
 * The lighting coach (PLAN.md 5.7): cheap numbers from each frame, turned into
 * one short tip at a time. Measured before the scan brightens the picture,
 * inside the guide (where the cube goes) and in a ring around it (the room).
 *
 * - "dark": even the brightest part of the cube is dim, more than the scan's
 *   own brightening can fix.
 * - "bright": the cube is washed out: much of it reads as plain white (a lamp
 *   or the sun right on it). The owner's top-light scan read stickers as white.
 * - "behind": the room around the cube is much brighter than the cube (a
 *   window or a lamp behind the user, so the cube is in shadow).
 * - "warm": white things look orange (a yellow lamp). Red and orange get hard
 *   to tell apart.
 *
 * A tip shows after it has been true for a while and goes away the same way,
 * so it doesn't flicker (`LightCoach`).
 */
import type { Box } from "./grid";
import type { LabImage } from "./image";

export type LightAdvice = "dark" | "bright" | "behind" | "warm";

export interface LightStats {
  /** Lightness most of the cube is under (95th percentile of the guide box). */
  boxBright: number;
  /** Middle lightness in the guide box. */
  boxMiddle: number;
  /** Middle lightness of the ring around the box (the room). */
  ringMiddle: number;
  /** Share of the box that's blown out (as light as the camera goes, colors lost). */
  washed: number;
  /** Yellowness (OKLab b) of the white things on the cube (0 if none show). */
  whiteCast: number;
}

/** Brightest part of the box under this: too dark. The scan brightens up to 1.8 times. */
export const DARK_BRIGHT = 0.47;
/** More than this share of the box plain white: washed out. */
export const WASHED_SHARE = 0.07;
/**
 * Blown out: OKLab lightness above this (the camera's brightest, where colors are lost).
 * A white sticker in good light stays under it.
 */
const WASHED_L = 0.975;
/** The room this much lighter than the cube (middle lightness): light behind. */
export const BEHIND_GAP = 0.28;
/** White things this yellow (OKLab b): warm light. Daylight white is about 0.01. */
export const WARM_CAST = 0.045;

function percentile(values: number[], share: number): number {
  if (values.length === 0) return 0;
  values.sort((a, b) => a - b);
  return values[Math.min(values.length - 1, Math.floor(values.length * share))]!;
}

/** The numbers the coach uses, for one frame. `box` is where the cube should be. */
export function lightStats(image: LabImage, box: Box): LightStats {
  const { width, height, L, a, b } = image;
  const x0 = Math.max(0, Math.floor(box.x));
  const y0 = Math.max(0, Math.floor(box.y));
  const x1 = Math.min(width, Math.ceil(box.x + box.width));
  const y1 = Math.min(height, Math.ceil(box.y + box.height));
  // The ring: half the box's size again on every side.
  const rx0 = Math.max(0, Math.floor(box.x - box.width / 2));
  const ry0 = Math.max(0, Math.floor(box.y - box.height / 2));
  const rx1 = Math.min(width, Math.ceil(box.x + box.width * 1.5));
  const ry1 = Math.min(height, Math.ceil(box.y + box.height * 1.5));

  const inBox: number[] = [];
  const ring: number[] = [];
  const boxPixels: number[] = [];
  let washed = 0;
  const step = 2;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = y * width + x;
      const l = L[i]!;
      if (x >= x0 && x < x1 && y >= y0 && y < y1) {
        inBox.push(l);
        boxPixels.push(i);
        if (l > WASHED_L) washed++;
      } else if (x >= rx0 && x < rx1 && y >= ry0 && y < ry1) {
        ring.push(l);
      }
    }
  }
  // White things on the cube: the lightest tenth of the box that isn't strongly colored
  // (white stickers). Red and orange are what warm light mixes up, and they're on the cube.
  const pale = boxPixels.filter((i) => Math.hypot(a[i]!, b[i]!) < 0.12);
  const cutoff = percentile(
    pale.map((i) => L[i]!),
    0.9,
  );
  const whites = pale.filter((i) => L[i]! >= cutoff && L[i]! > 0.6);
  const boxCount = inBox.length || 1;
  return {
    boxBright: percentile([...inBox], 0.95),
    boxMiddle: percentile(inBox, 0.5),
    ringMiddle: percentile(ring, 0.5),
    washed: washed / boxCount,
    whiteCast: percentile(
      whites.map((i) => b[i]!),
      0.5,
    ),
  };
}

/** The tip for one frame's numbers (the most important first), or null if the light is fine. */
export function adviceFor(stats: LightStats): LightAdvice | null {
  if (stats.boxBright < DARK_BRIGHT) return "dark";
  if (stats.ringMiddle - stats.boxMiddle > BEHIND_GAP) return "behind";
  if (stats.washed > WASHED_SHARE) return "bright";
  if (stats.whiteCast > WARM_CAST) return "warm";
  return null;
}

/** Frames a tip must hold before it shows, and be gone before it clears. */
export const COACH_FRAMES = 8;

/** Turns each frame's tip into a steady one: one tip at a time, no flicker. */
export class LightCoach {
  private shown: LightAdvice | null = null;
  private candidate: LightAdvice | null = null;
  private count = 0;

  /** Looks at one frame; returns the tip to show now. */
  look(image: LabImage, box: Box): LightAdvice | null {
    return this.next(adviceFor(lightStats(image, box)));
  }

  /** The steady tip, given this frame's tip. */
  next(advice: LightAdvice | null): LightAdvice | null {
    if (advice === this.shown) {
      this.candidate = null;
      this.count = 0;
      return this.shown;
    }
    if (advice === this.candidate) this.count++;
    else {
      this.candidate = advice;
      this.count = 1;
    }
    if (this.count >= COACH_FRAMES) {
      this.shown = advice;
      this.candidate = null;
      this.count = 0;
    }
    return this.shown;
  }
}
