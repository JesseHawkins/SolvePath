/**
 * Warm-up and the benchmark (PLAN.md 6.2 and 2.4). The worker calls
 * warmUp() when the solve page opens, so the first solve is quick. The
 * Benchmark page runs runBenchmark() in a fresh worker and shows the
 * numbers, so we can check speed on the family's real phones.
 */
import {
  applyMoves,
  FACE_MOVES,
  solvedState,
  type CubeState,
  type Move,
} from "@solvepath/cube-core";
import { now } from "./clock";
import { edgeTable } from "./edgetables";
import type { MethodId } from "./plan";
import { initShortest } from "./shortest";
import { warmUpRoux } from "./roux";
import { planReachesGoal, solve } from "./solve";
import { warmUpZz } from "./zz";

export interface WarmUpTimes {
  /** Building the CFOP cross table, in milliseconds. */
  crossMs: number;
  /** Building the Beginner cross tables. */
  beginnerMs: number;
  /** Building the Shortest search's tables. */
  shortestMs: number;
  /** Building the Roux tables (blocks and the last six edges). */
  rouxMs: number;
  /** Building the ZZ tables (EOLine and blocks). */
  zzMs: number;
}

function timed(work: () => void): number {
  const start = now();
  work();
  return now() - start;
}

/** Builds every table the solvers need (safe to call again: it's quick once built). */
export function warmUp(): WarmUpTimes {
  const subsets = [1, 2, 3, 4].flatMap((n) => subsetsOf([0, 1, 2, 3], n));
  return {
    crossMs: timed(() => edgeTable([4, 5, 6, 7])),
    beginnerMs: timed(() => subsets.forEach((s) => edgeTable(s))),
    shortestMs: timed(() => initShortest()),
    rouxMs: timed(() => warmUpRoux()),
    zzMs: timed(() => warmUpZz()),
  };
}

function subsetsOf(items: number[], n: number): number[][] {
  if (n === 0) return [[]];
  return items.flatMap((x, i) => subsetsOf(items.slice(i + 1), n - 1).map((rest) => [x, ...rest]));
}

/** The same random cubes every time, from a seed (40 random face turns each). */
export function seededCubes(count: number, seed: number): CubeState[] {
  let s = seed >>> 0;
  const next = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
  return Array.from({ length: count }, () => {
    const moves: Move[] = Array.from(
      { length: 40 },
      () => FACE_MOVES[Math.floor(next() * FACE_MOVES.length)]!,
    );
    return applyMoves(solvedState(), moves);
  });
}

export interface MethodTimes {
  method: MethodId;
  solves: number;
  averageMs: number;
  slowestMs: number;
  averageMoves: number;
}

export interface BenchmarkResult {
  warmUp: WarmUpTimes;
  methods: MethodTimes[];
  /** For the Shortest method: how many moves, on average, for each amount of search time. */
  shortest: { timeMs: number; averageMoves: number }[];
}

export interface BenchmarkOptions {
  count?: number;
  /** The Shortest search times to try, in milliseconds. */
  shortestTimes?: number[];
  shortestCount?: number;
}

export function runBenchmark(options: BenchmarkOptions = {}): BenchmarkResult {
  const warm = warmUp();
  const cubes = seededCubes(options.count ?? 50, 2026);
  const methods = (["beginner", "cfop2", "cfop", "roux", "zz"] as const).map((method) => {
    let total = 0;
    let slowest = 0;
    let moves = 0;
    for (const state of cubes) {
      let plan!: ReturnType<typeof solve>;
      const ms = timed(() => (plan = solve(state, { method })));
      if (!planReachesGoal(state, plan)) throw new Error(`${method} failed a benchmark cube.`);
      total += ms;
      slowest = Math.max(slowest, ms);
      moves += plan.totalMoves;
    }
    return {
      method,
      solves: cubes.length,
      averageMs: total / cubes.length,
      slowestMs: slowest,
      averageMoves: moves / cubes.length,
    };
  });
  const few = cubes.slice(0, options.shortestCount ?? 5);
  const shortest = (options.shortestTimes ?? [100, 500, 1000]).map((timeMs) => ({
    timeMs,
    averageMoves:
      few.reduce((n, state) => n + solve(state, { method: "shortest", timeMs }).totalMoves, 0) /
      few.length,
  }));
  return { warmUp: warm, methods, shortest };
}
