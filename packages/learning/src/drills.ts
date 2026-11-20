/**
 * Stage drills (spec 5.7, PLAN.md 8.1): a cube with every earlier stage of a method
 * solved and one stage to practice, made from solved by legal moves only:
 * a random scramble, then the method's own moves for the earlier stages.
 */
import { applyMoves, solvedState, type CubeState, type Move } from "@solvepath/cube-core";
import {
  beginnerStages,
  cfopStages,
  moveCount,
  progressOf,
  rouxStages,
  zzStages,
  type SolveStage,
} from "@solvepath/solvers";
import { setupMoves } from "./setup";

export type DrillMethod = "beginner" | "cfop2" | "cfop" | "roux" | "zz";

export interface DrillDef {
  id: string;
  method: DrillMethod;
  /** The stage to practice (a solver stage kind). */
  stage: string;
  /** For F2L: practice only the last pair (the other three done). */
  lastPair?: boolean;
  /** Later stages that are part of the same step (like Roux's last six edges, in three parts). */
  through?: string[];
}

export const DRILLS: readonly DrillDef[] = [
  { id: "drill.beginner.cross", method: "beginner", stage: "beginner.cross" },
  { id: "drill.beginner.corners", method: "beginner", stage: "beginner.corners" },
  { id: "drill.beginner.edges", method: "beginner", stage: "beginner.edges" },
  { id: "drill.beginner.yellow-cross", method: "beginner", stage: "beginner.yellow-cross" },
  { id: "drill.beginner.yellow-edges", method: "beginner", stage: "beginner.yellow-edges" },
  { id: "drill.beginner.yellow-corners", method: "beginner", stage: "beginner.yellow-corners" },
  { id: "drill.beginner.orient", method: "beginner", stage: "beginner.orient" },
  { id: "drill.cfop.cross", method: "cfop", stage: "cross" },
  { id: "drill.cfop.f2l", method: "cfop", stage: "f2l" },
  { id: "drill.cfop.last-pair", method: "cfop", stage: "f2l", lastPair: true },
  { id: "drill.cfop2.eo", method: "cfop2", stage: "eo" },
  { id: "drill.cfop2.ocll", method: "cfop2", stage: "ocll" },
  { id: "drill.cfop2.cp", method: "cfop2", stage: "cp" },
  { id: "drill.cfop2.ep", method: "cfop2", stage: "ep" },
  { id: "drill.cfop.oll", method: "cfop", stage: "oll" },
  { id: "drill.cfop.pll", method: "cfop", stage: "pll" },
  { id: "drill.roux.fb", method: "roux", stage: "roux.fb" },
  { id: "drill.roux.sb", method: "roux", stage: "roux.sb" },
  { id: "drill.roux.cmll", method: "roux", stage: "roux.cmll" },
  { id: "drill.roux.lse", method: "roux", stage: "roux.eo", through: ["roux.ulur", "roux.lse"] },
  { id: "drill.zz.eoline", method: "zz", stage: "zz.eoline" },
  { id: "drill.zz.left", method: "zz", stage: "zz.left" },
  { id: "drill.zz.right", method: "zz", stage: "zz.right" },
  { id: "drill.zz.ll", method: "zz", stage: "ocll", through: ["pll", "auf"] },
];

export function drillById(id: string): DrillDef | undefined {
  return DRILLS.find((d) => d.id === id);
}

export interface Drill {
  def: DrillDef;
  /** The cube to practice on (as made from the scramble, in the user's frame). */
  state: CubeState;
  /** Moves that make it from a solved cube held white on top, green in front. */
  setup: Move[];
}

/** White is on the solved cube's U face (the app's usual colors). */
const WHITE = "U";

export function methodStages(method: DrillMethod, state: CubeState): SolveStage[] {
  if (method === "beginner") return beginnerStages(state, WHITE);
  if (method === "roux") return rouxStages(state, WHITE);
  if (method === "zz") return zzStages(state, WHITE);
  return cfopStages(state, { twoLook: method === "cfop2", crossFace: WHITE });
}

/** Where the drill's stage starts in the method's stages, or -1. */
function targetIndex(def: DrillDef, stages: readonly SolveStage[]): number {
  if (!def.lastPair) return stages.findIndex((s) => s.kind === def.stage);
  // The fourth pair: the last F2L stage, with the other three before it.
  const pairs = stages.flatMap((s, i) => (s.kind === "f2l" ? [i] : []));
  return pairs.length === 0 ? -1 : pairs[pairs.length - 1]!;
}

/**
 * True if the cube is right for the drill: every earlier stage done (the method has no
 * turns to make before the drill's stage) and the drill's stage not done.
 */
export function isDrillState(def: DrillDef, state: CubeState): boolean {
  const stages = methodStages(def.method, state);
  if (def.lastPair) {
    const progress = progressOf(state, WHITE);
    return progress.cross && progress.pairs === 3;
  }
  const at = stages.findIndex((s) => s.kind === def.stage);
  if (at < 0 || moveCount(stages[at]!.moves) === 0) return false;
  return stages.slice(0, at).every((s) => moveCount(s.moves) === 0);
}

/**
 * A drill from a scramble (moves from solved), or null if this scramble doesn't give one
 * (the stage happened to be done already): try another scramble.
 */
export function makeDrill(def: DrillDef, scramble: readonly Move[]): Drill | null {
  const start = applyMoves(solvedState(), scramble);
  const stages = methodStages(def.method, start);
  const at = targetIndex(def, stages);
  if (at < 0) return null;
  const before = stages.slice(0, at).flatMap((s) => s.moves);
  const state = applyMoves(start, before);
  if (!isDrillState(def, state)) return null;
  return { def, state, setup: setupMoves(state) };
}

const isRotation = (m: Move) => m.family === "x" || m.family === "y" || m.family === "z";

/** A drill's step, ready to show move by move. */
export interface DrillSteps {
  /** The drill cube turned the way the step starts (earlier whole-cube turns done). */
  held: CubeState;
  /** The method's moves for the whole step from there (every corner, every pair). */
  moves: Move[];
}

/**
 * The method's moves for a drill cube's step, for a lesson's "See it". Earlier stages of a
 * drill cube are only whole-cube turns (like turning it over), so they're done first, along
 * with the step's own opening whole-cube turns. Null if the cube isn't a drill cube.
 */
export function drillSteps(def: DrillDef, state: CubeState): DrillSteps | null {
  const stages = methodStages(def.method, state);
  const first = targetIndex(def, stages);
  if (first < 0) return null;
  let last = first;
  const partOf = (kind: string | undefined) =>
    kind === def.stage || (kind !== undefined && (def.through ?? []).includes(kind));
  while (!def.lastPair && partOf(stages[last + 1]?.kind)) last++;
  const before = stages.slice(0, first).flatMap((s) => s.moves);
  if (before.some((m) => !isRotation(m))) return null;
  const moves = stages.slice(first, last + 1).flatMap((s) => s.moves);
  const turns = moves.findIndex((m) => !isRotation(m));
  const lead = turns === -1 ? moves.length : turns;
  return {
    held: applyMoves(state, [...before, ...moves.slice(0, lead)]),
    moves: moves.slice(lead),
  };
}
