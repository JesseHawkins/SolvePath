/**
 * Marking by keyboard (PLAN.md 12.3): a cursor on the stickers you can see (top, front,
 * right). The arrow keys move it the way the arrow points on the screen, so it feels the
 * same whatever the view. Enter or Space marks the piece under it.
 */
import { STICKERS, type Vec3 } from "@solvepath/cube-core";
import type { Project } from "./swipe";

/** The sides the normal view shows. */
const VISIBLE = new Set(["U", "F", "R"]);
/** Where the cursor starts: the middle of the front. */
export const KEY_CURSOR_START = 22;

export type ArrowKey = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
const DIRECTIONS: Record<ArrowKey, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};
export const isArrowKey = (key: string): key is ArrowKey => key in DIRECTIONS;

/** The middle of a sticker, in the 3D view's units. */
export function stickerPoint(place: number): Vec3 {
  const info = STICKERS[place]!;
  return [
    info.cubie[0] + info.normal[0] * 0.5,
    info.cubie[1] + info.normal[1] * 0.5,
    info.cubie[2] + info.normal[2] * 0.5,
  ];
}

/**
 * The visible sticker the arrow key moves to from `place`: the nearest one that lies
 * within 60 degrees of the arrow's direction on screen. Stays put at an edge.
 */
export function nextPlace(place: number, key: ArrowKey, project: Project): number {
  const [dx, dy] = DIRECTIONS[key];
  const from = project(stickerPoint(place));
  let best = place;
  let bestScore = Infinity;
  for (const s of STICKERS) {
    if (!VISIBLE.has(s.face) || s.index === place) continue;
    const to = project(stickerPoint(s.index));
    const vx = to.x - from.x;
    const vy = to.y - from.y;
    const length = Math.hypot(vx, vy);
    if (length < 1e-6) continue;
    const along = (vx * dx + vy * dy) / length;
    if (along < 0.5) continue; // more than 60 degrees off
    // Prefer near stickers, ones straight ahead, and the same row or column of the side.
    const here = STICKERS[place]!;
    const inLine = s.face === here.face && (dx !== 0 ? s.row === here.row : s.col === here.col);
    const score = length * (2 - along) * (inLine ? 0.8 : 1);
    if (score < bestScore) {
      bestScore = score;
      best = s.index;
    }
  }
  return best;
}
