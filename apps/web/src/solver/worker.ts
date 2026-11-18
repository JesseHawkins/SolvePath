/**
 * The solver worker (PLAN.md 6): solving runs here, off the main thread,
 * so the page never freezes. Cubes come in as 54 sticker numbers.
 */
import * as Comlink from "comlink";
import {
  runBenchmark,
  setupFor,
  solve,
  warmUp,
  type BenchmarkOptions,
  type SolveOptions,
} from "@solvepath/solvers";

const api = {
  warmUp,
  solve: (state: Uint8Array, options: SolveOptions) => solve(state, options),
  /** Moves that make this real cube from solved, in the usual hold. */
  setupFor: (state: Uint8Array) => setupFor(state, { timeMs: 100 }),
  benchmark: (options: BenchmarkOptions) => runBenchmark(options),
};

export type SolverApi = typeof api;

Comlink.expose(api);
