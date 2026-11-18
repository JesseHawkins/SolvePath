/**
 * The solver worker (PLAN.md 6): solving runs here, off the main thread,
 * so the page never freezes. Cubes come in as 54 sticker numbers.
 */
import * as Comlink from "comlink";
import {
  runBenchmark,
  solve,
  warmUp,
  type BenchmarkOptions,
  type SolveOptions,
} from "@solvepath/solvers";

const api = {
  warmUp,
  solve: (state: Uint8Array, options: SolveOptions) => solve(state, options),
  benchmark: (options: BenchmarkOptions) => runBenchmark(options),
};

export type SolverApi = typeof api;

Comlink.expose(api);
