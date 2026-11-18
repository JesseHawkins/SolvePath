/**
 * The pieces a step works on, so the Solve page can mark them while you do it.
 *
 * A piece counts if the step puts it in its place (its colors match the
 * centers around it) when it wasn't before. The top layer may still be a turn
 * away from lining up (that's done last), so each side is checked with the
 * best turn of the top. Steps that only flip pieces over (like OLL) mark nothing.
 */
import {
  applyMoves,
  CENTER_STICKERS,
  colorAt,
  parseAlg,
  STICKERS,
  type CubeState,
} from "@solvepath/cube-core";
import type { SolvePlan } from "@solvepath/solvers";
import { MARK_COLORS, type Marks } from "../cube3d/marks";
import { stageStarts, stateAfter } from "./follow";

/**
 * Steps that put pieces in place, and which pieces they're about. "low" means
 * only pieces below the top layer (a top piece that lands by luck isn't the point).
 */
const PLACING: Record<string, { corners: boolean; edges: boolean; low?: boolean }> = {
  cross: { corners: false, edges: true },
  f2l: { corners: true, edges: true, low: true },
  cp: { corners: true, edges: false },
  ep: { corners: false, edges: true },
  pll: { corners: true, edges: true },
  "beginner.cross": { corners: false, edges: true },
  "beginner.flip": { corners: false, edges: true },
  "beginner.corners": { corners: true, edges: false, low: true },
  "beginner.edges": { corners: false, edges: true, low: true },
  "beginner.yellow-edges": { corners: false, edges: true },
  "beginner.yellow-corners": { corners: true, edges: false },
};
/** More than this, and the marks would be more confusing than helpful. */
const MOST = 8;

/** Each piece (not centers): the places of its stickers, corners first. */
const PIECES: number[][] = (() => {
  const groups = new Map<string, number[]>();
  for (const s of STICKERS) {
    const k = s.cubie.join(",");
    groups.set(k, [...(groups.get(k) ?? []), s.index]);
  }
  return [...groups.values()]
    .filter((g) => g.length > 1)
    .sort((a, b) => b.length - a.length || a[0]! - b[0]!);
})();

const centerColor = (state: CubeState, place: number) =>
  colorAt(state, Object.values(CENTER_STICKERS)[Math.floor(place / 9)]!);

/** For each piece in place: "placed" (right spot) and "solved" (and the right way round). */
function inPlace(state: CubeState): { placed: Set<number>; solved: Set<number> } {
  const placed = new Set<number>();
  const solved = new Set<number>();
  for (const places of PIECES) {
    const id = Math.min(...places.map((p) => state[p]!));
    const colors = places.map((p) => colorAt(state, p)).sort();
    const centers = places.map((p) => centerColor(state, p)).sort();
    if (colors.every((c, i) => c === centers[i])) placed.add(id);
    if (places.every((p) => colorAt(state, p) === centerColor(state, p))) solved.add(id);
  }
  return { placed, solved };
}

const TOP_TURNS = ["", "U", "U2", "U'"].map((a) => parseAlg(a));

/** The state, with the turn of the top that puts the most pieces in place. */
function bestTop(state: CubeState) {
  return TOP_TURNS.map((turn) => inPlace(applyMoves(state, turn))).reduce((best, x) =>
    x.placed.size + x.solved.size > best.placed.size + best.solved.size ? x : best,
  );
}

/** The marks for stage `index` of a plan that starts from `start`. */
export function stageMarks(start: CubeState, plan: SolvePlan, index: number): Marks {
  const stage = plan.stages[index];
  const kind = stage ? PLACING[stage.kind] : undefined;
  if (!stage || !kind || stage.moves.length === 0) return {};
  const from = stageStarts(plan)[index]!;
  const before = stateAfter(start, plan, from);
  const after = stateAfter(start, plan, from + stage.moves.length);
  const was = bestTop(before);
  const now = bestTop(after);
  const pieces = PIECES.filter(
    (places) =>
      (places.length === 3 ? kind.corners : kind.edges) &&
      // The top layer is the 9 places on the U side, as the cube is held after the step.
      !(kind.low === true && places.some((p) => p < 9)),
  )
    .map((places) => places.map((p) => after[p]!))
    .filter((ids) => {
      const id = Math.min(...ids);
      return (
        (now.placed.has(id) && !was.placed.has(id)) || (now.solved.has(id) && !was.solved.has(id))
      );
    });
  if (pieces.length > MOST) return {};
  const marks: Record<number, Marks[number]> = {};
  pieces.forEach((ids, i) => {
    const mark = {
      color: MARK_COLORS[i % MARK_COLORS.length]!,
      pattern: i < MARK_COLORS.length ? ("ring" as const) : ("stripes" as const),
    };
    for (const id of ids) marks[id] = mark;
  });
  return marks;
}
