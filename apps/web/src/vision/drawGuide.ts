/** Drawing the scan guide over the camera picture: a corner's hexagon, or a face's square. */
import { faceMaps, type Point } from "@solvepath/vision";
import { contrastRatio } from "../theme/contrast";
import type { useThemeTokens } from "../theme/useThemeTokens";
import type { CornerWorkerFrame } from "./worker";

export type Tokens = ReturnType<typeof useThemeTokens>;

/** A line that shows on any background: dark underneath, light (or green) on top. */
function strokeTwice(ctx: CanvasRenderingContext2D, top: string) {
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = top;
  ctx.stroke();
}

/** A center square to show: its color (as #rrggbb) and letter. */
export interface CenterMark {
  color: string;
  letter: string;
}

/**
 * The letter color that stands out most on a square's color: black or white,
 * whichever has the higher contrast. (The most contrast any color can have
 * against another is always with black or white, never with a hue across the
 * color wheel: opposite hues can be equally bright and blur together.)
 */
function letterColor(background: string): string {
  return contrastRatio(background, "#000000") >= contrastRatio(background, "#ffffff")
    ? "#000000"
    : "#ffffff";
}

/**
 * Fills a center square (given by its 4 corners, any perspective) with a
 * color, and writes a bold letter in the middle (black or white, whichever stands out more). `size` is the letter
 * height, the same for every square. Readable in a mirrored preview too.
 */
function centerMark(
  ctx: CanvasRenderingContext2D,
  corners: readonly Point[],
  middle: Point,
  size: number,
  mark: CenterMark,
  mirrored: boolean,
) {
  ctx.beginPath();
  corners.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = mark.color;
  ctx.fill();
  ctx.save();
  ctx.translate(middle.x, middle.y);
  if (mirrored) ctx.scale(-1, 1);
  ctx.fillStyle = letterColor(mark.color);
  ctx.font = `bold ${Math.round(size)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(mark.letter, 0, size * 0.06);
  ctx.restore();
}

/** The 3x3 grid of each face of a corner view, through its corner points. */
function cornerGrid(ctx: CanvasRenderingContext2D, points: readonly Point[]) {
  ctx.beginPath();
  for (const map of faceMaps(points)) {
    for (let k = 0; k <= 3; k++) {
      for (const [a, b] of [
        [map(k / 3, 0), map(k / 3, 1)],
        [map(0, k / 3), map(1, k / 3)],
      ] as const) {
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
    }
  }
}

/**
 * Draws the guide for a two-corner scan: the hexagon with each face's grid
 * for a corner picture, or a square with the center's color letter for an
 * extra face picture.
 */
export function drawCornerGuide(
  ctx: CanvasRenderingContext2D,
  frame: CornerWorkerFrame,
  ask: CenterMark | null,
  topMark: CenterMark | null,
  wanted: CenterMark[] | null,
  lit: boolean,
  mirrored: boolean,
  tokens: Tokens,
) {
  const top = lit ? tokens.success : "rgba(255,255,255,0.95)";
  if (frame.step === "extra" || frame.step === "faces") {
    const tg = frame.extraTarget;
    const cell = tg.width / 3;
    // Low light: a bar above the square, in the color of the side that goes on top.
    if (topMark) {
      const height = cell * 0.36;
      const y = tg.y - height - cell * 0.05;
      const bar = [
        { x: tg.x, y },
        { x: tg.x + tg.width, y },
        { x: tg.x + tg.width, y: y + height },
        { x: tg.x, y: y + height },
      ];
      const middle = { x: tg.x + tg.width / 2, y: y + height / 2 };
      centerMark(ctx, bar, middle, height * 0.8, topMark, mirrored);
    }
    // The center square shows which side: its color, with a bold black letter.
    if (ask) {
      const x = tg.x + cell;
      const y = tg.y + cell;
      const square = [
        { x, y },
        { x: x + cell, y },
        { x: x + cell, y: y + cell },
        { x, y: y + cell },
      ];
      centerMark(ctx, square, { x: x + cell / 2, y: y + cell / 2 }, cell * 0.55, ask, mirrored);
    }
    ctx.beginPath();
    for (let k = 0; k <= 3; k++) {
      ctx.moveTo(tg.x + (k * tg.width) / 3, tg.y);
      ctx.lineTo(tg.x + (k * tg.width) / 3, tg.y + tg.height);
      ctx.moveTo(tg.x, tg.y + (k * tg.height) / 3);
      ctx.lineTo(tg.x + tg.width, tg.y + (k * tg.height) / 3);
    }
    strokeTwice(ctx, top);
    return;
  }
  if (frame.step === "done") return;
  // Second picture: each face's center square shows the color that goes there.
  // Filled first, so the grid lines sit on top. One letter size for all three.
  if (wanted) {
    const g = frame.guide;
    const size = (Math.hypot(g[2]!.x - g[0]!.x, g[2]!.y - g[0]!.y) / 3) * 0.5;
    faceMaps(g).forEach((map, i) => {
      const mark = wanted[i];
      if (!mark) return;
      const square = [map(1 / 3, 1 / 3), map(2 / 3, 1 / 3), map(2 / 3, 2 / 3), map(1 / 3, 2 / 3)];
      centerMark(ctx, square, map(0.5, 0.5), size, mark, mirrored);
    });
  }
  cornerGrid(ctx, frame.guide);
  strokeTwice(ctx, top);
  // Where we see the cube, if it isn't lined up yet: a thin dashed hexagon.
  if (frame.corner && !lit) {
    ctx.beginPath();
    frame.corner
      .slice(1)
      .forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = tokens.warning;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
