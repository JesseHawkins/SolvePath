/**
 * The solver worker (PLAN.md 6): solving runs here, off the main thread,
 * so the page never freezes. Cubes come in as 54 sticker numbers.
 */
import * as Comlink from "comlink";
import { easyScramble } from "@solvepath/algs";
import { applyMoves, formatAlg, type CubeState, type Move } from "@solvepath/cube-core";
import {
  caseCube,
  drillById,
  makeDrill,
  makeQuestion,
  methodStages,
  type DrillMethod,
  type QuizQuestion,
} from "@solvepath/learning";
import {
  runBenchmark,
  setPreferredAlgs,
  setupFor,
  solve,
  warmUp,
  type BenchmarkOptions,
  type SolveOptions,
} from "@solvepath/solvers";

/** A random 25-turn mix (plenty for drills and questions). */
const mix = () => easyScramble(25);

export interface DrillCube {
  state: CubeState;
  /** The same cube, turned the way the step starts. */
  held: CubeState;
  /** Moves that make it from solved (white on top, green in front). */
  setup: string;
  /** The method's moves for the step, from `held` (for "See it"). */
  stage: Move[];
}

function drill(id: string): DrillCube | null {
  const def = drillById(id);
  if (!def) return null;
  for (let tries = 0; tries < 50; tries++) {
    const made = makeDrill(def, mix());
    if (!made) continue;
    const stages = methodStages(def.method, made.state);
    const at = def.lastPair
      ? stages.map((s) => s.kind).lastIndexOf("f2l")
      : stages.findIndex((s) => s.kind === def.stage);
    // Show it already held the way the step starts: whole-cube turns at the start are done.
    const moves = stages[at]?.moves ?? [];
    const turns = moves.findIndex((m) => m.family !== "x" && m.family !== "y" && m.family !== "z");
    const lead = turns === -1 ? moves.length : turns;
    return {
      state: made.state,
      held: applyMoves(made.state, moves.slice(0, lead)),
      setup: formatAlg(made.setup),
      stage: moves.slice(lead),
    };
  }
  return null;
}

function question(method: DrillMethod, stages: string[]): QuizQuestion | null {
  for (let tries = 0; tries < 50; tries++) {
    const q = makeQuestion(method, stages, mix());
    if (q) return q;
  }
  return null;
}

const api = {
  warmUp,
  solve: (state: Uint8Array, options: SolveOptions) => solve(state, options),
  /** Moves that make this real cube from solved, in the usual hold. */
  setupFor: (state: Uint8Array) => setupFor(state, { timeMs: 100 }),
  benchmark: (options: BenchmarkOptions) => runBenchmark(options),
  /** "My algorithms": the player's picks, used by CFOP from now on. */
  setPreferred: (picks: Record<string, string>) => setPreferredAlgs(picks),
  drill,
  caseCube: (id: string) => {
    const made = caseCube(id);
    return { state: made.state, setup: formatAlg(made.setup) };
  },
  question,
};

export type SolverApi = typeof api;

Comlink.expose(api);
