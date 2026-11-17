/**
 * The target grid: where the user should hold the cube on screen.
 *
 * A fixed 3x3 grid in the middle of the picture tells the user how far away
 * to hold the cube (the face fills the grid), leaves room around it for the
 * hand, and keeps fingers off the face. This is the usual pattern for
 * camera capture of a known shape (like scanning a check or an ID card): a
 * fixed guide, a clear "lined up" signal, then capture.
 */
import { poseCorners, type Box, type GridPose } from "./grid";

/** The target face is a centered square, this share of the picture's short side. */
export const TARGET_SHARE = 0.36;
/** We look for the face this far around the target (share of the target's size, each side). */
export const SEARCH_MARGIN = 0.35;
/** "Lined up" means the face covers the target at least this well (overlap, 0 to 1). */
export const MIN_ALIGNMENT = 0.8;
/**
 * Once lined up, the face stays "lined up" down to this overlap. Two
 * thresholds (hysteresis) stop the signal flickering when the cube sits
 * right at the edge, which would keep restarting the countdown.
 */
export const KEEP_ALIGNMENT = 0.7;
/**
 * A face this close to the target's size counts as the right size. The grid
 * hugs the stickers on a stickered cube, which makes it look up to about 10%
 * small even when the cube is held just right.
 */
const SIZE_SLACK = 0.12;
/**
 * A face narrower or wider than this (width / height) is turned away from
 * the camera. 0.15 is about a 30 degree turn; the finder's own wobble is
 * up to about 0.1.
 */
const ASPECT_SLACK = 0.15;

export function guideTarget(width: number, height: number, share = TARGET_SHARE): Box {
  const side = Math.min(width, height) * share;
  return { x: (width - side) / 2, y: (height - side) / 2, width: side, height: side };
}

/** Where we look for the face: the target plus room around it. */
export function searchArea(target: Box): Box {
  const m = target.width * SEARCH_MARGIN;
  return {
    x: target.x - m,
    y: target.y - m,
    width: target.width + 2 * m,
    height: target.height + 2 * m,
  };
}

type Point = { x: number; y: number };

function area(poly: readonly Point[]): number {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    sum += p.x * q.y - q.x * p.y;
  }
  return Math.abs(sum) / 2;
}

/** The part of a convex polygon inside an axis-aligned box (Sutherland-Hodgman clipping). */
function clipToBox(poly: readonly Point[], box: Box): Point[] {
  const edges: [(p: Point) => number][] = [
    [(p) => p.x - box.x],
    [(p) => box.x + box.width - p.x],
    [(p) => p.y - box.y],
    [(p) => box.y + box.height - p.y],
  ];
  let out = [...poly];
  for (const [inside] of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const p = input[i]!;
      const q = input[(i + 1) % input.length]!;
      const dp = inside(p);
      const dq = inside(q);
      if (dp >= 0) out.push(p);
      if (dp >= 0 !== dq >= 0) {
        const t = dp / (dp - dq);
        out.push({ x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) });
      }
    }
    if (out.length === 0) return [];
  }
  return out;
}

/**
 * How well a found face lines up with the target: overlap divided by the
 * area of both together (0 = not at all, 1 = exactly). A size within
 * SIZE_SLACK of the target counts as exact, so stickered cubes aren't
 * marked down for the gaps around their stickers.
 */
export function alignment(pose: GridPose, target: Box): number {
  const ratio = pose.size / target.height;
  const size = Math.abs(ratio - 1) <= SIZE_SLACK ? target.height : pose.size;
  const face = poseCorners({ ...pose, size });
  const both = area(clipToBox(face, target));
  const union = area(face) + target.width * target.height - both;
  return union > 0 ? both / union : 0;
}

/** True if the face is held straight at the camera (not turned partway). */
export function facesCamera(pose: GridPose): boolean {
  return Math.abs(pose.aspect - 1) <= ASPECT_SLACK;
}

/** What to fix so a face lines up with the target, most important first. */
export type AlignmentAdvice = "center" | "closer" | "back" | "straighten";

export function alignmentAdvice(pose: GridPose, target: Box): AlignmentAdvice | null {
  const cx = target.x + target.width / 2;
  const cy = target.y + target.height / 2;
  if (Math.hypot(pose.cx - cx, pose.cy - cy) > 0.12 * target.width) return "center";
  const ratio = pose.size / target.height;
  if (ratio < 1 - SIZE_SLACK) return "closer";
  if (ratio > 1 + SIZE_SLACK) return "back";
  if (!facesCamera(pose) || Math.abs(pose.angle) > 0.12) return "straighten";
  return null;
}
