/**
 * Statistics (spec 5.8, PLAN.md C7). Averages of 5 follow the WCA: drop the best
 * and worst, average the rest. Bigger averages follow csTimer: drop 5% from each
 * end, rounded up (ao12 drops 1 and 1, ao50 3 and 3, ao100 5 and 5, ao1000 50 and 50).
 * A DNF counts as the slowest time; too many DNFs make the average a DNF.
 */
import type { Penalty } from "./machine";

export interface TimedSolve {
  timeMs: number;
  penalty: Penalty;
}

/** A DNF, as a number: slower than anything. */
export const DNF = Number.POSITIVE_INFINITY;

/**
 * The time that counts: cut to hundredths of a second (WCA 9f1), with +2 added, or DNF.
 * Averages, bests, and the clock then all agree on what a time was.
 */
export function effectiveMs(solve: TimedSolve): number {
  if (solve.penalty === "dnf") return DNF;
  return Math.floor(solve.timeMs / 10) * 10 + (solve.penalty === "plus2" ? 2000 : 0);
}

/** How many to drop from each end of an average of `n` (csTimer's "5%", rounded up). */
export function trimCount(n: number): number {
  if (n < 3) return 0;
  const trim = Math.ceil((n * 5) / 100);
  // Never drop everything (csTimer does the same).
  return 2 * trim >= n ? Math.max(trim - 1, 0) : trim;
}

/** Trimmed average of exactly these solves: ms, DNF, or null with no solves. */
export function averageOf(solves: readonly TimedSolve[]): number | null {
  const n = solves.length;
  if (n === 0) return null;
  const trim = trimCount(n);
  const times = solves.map(effectiveMs).sort((a, b) => a - b);
  const kept = times.slice(trim, n - trim);
  if (kept.some((t) => t === DNF)) return DNF;
  return kept.reduce((a, b) => a + b, 0) / kept.length;
}

/** Plain mean of exactly these solves (mo3): any DNF makes it a DNF. */
export function meanOf(solves: readonly TimedSolve[]): number | null {
  if (solves.length === 0) return null;
  const times = solves.map(effectiveMs);
  if (times.some((t) => t === DNF)) return DNF;
  return times.reduce((a, b) => a + b, 0) / times.length;
}

export type StatKind = "single" | "mo3" | "ao5" | "ao12" | "ao50" | "ao100" | "ao1000";
export const STAT_KINDS: readonly StatKind[] = [
  "single",
  "mo3",
  "ao5",
  "ao12",
  "ao50",
  "ao100",
  "ao1000",
];
export const STAT_SIZE: Record<StatKind, number> = {
  single: 1,
  mo3: 3,
  ao5: 5,
  ao12: 12,
  ao50: 50,
  ao100: 100,
  ao1000: 1000,
};

function windowValue(kind: StatKind, window: readonly TimedSolve[]): number | null {
  if (kind === "single") return window.length === 1 ? effectiveMs(window[0]!) : null;
  return kind === "mo3" ? meanOf(window) : averageOf(window);
}

/**
 * The stat over every run of `size` solves in a row (oldest first): entry i is the
 * stat of the solves ending at i, or null before there are enough.
 */
export function rolling(kind: StatKind, solves: readonly TimedSolve[]): (number | null)[] {
  const size = STAT_SIZE[kind];
  return solves.map((_, i) =>
    i + 1 < size ? null : windowValue(kind, solves.slice(i + 1 - size, i + 1)),
  );
}

export interface StatLine {
  kind: StatKind;
  /** The latest solves' value (null with too few solves). */
  current: number | null;
  /** The best ever in this list (null with too few). */
  best: number | null;
}

function minOf(values: readonly (number | null)[]): number | null {
  let best: number | null = null;
  for (const v of values) if (v !== null && (best === null || v < best)) best = v;
  return best;
}

export interface SessionStats {
  count: number;
  /** Solves that weren't DNFs. */
  finished: number;
  /** Mean of the finished solves (null with none). */
  mean: number | null;
  /** Standard deviation of the finished solves (ms), or null with fewer than 2. */
  deviation: number | null;
  lines: StatLine[];
}

/** Everything the stats panel shows, for solves in the order they were done. */
export function sessionStats(solves: readonly TimedSolve[]): SessionStats {
  const finishedTimes = solves.map(effectiveMs).filter((t) => t !== DNF);
  const mean =
    finishedTimes.length === 0
      ? null
      : finishedTimes.reduce((a, b) => a + b, 0) / finishedTimes.length;
  const deviation =
    mean === null || finishedTimes.length < 2
      ? null
      : Math.sqrt(
          finishedTimes.reduce((a, t) => a + (t - mean) ** 2, 0) / (finishedTimes.length - 1),
        );
  const lines = STAT_KINDS.map((kind) => {
    const all = rolling(kind, solves);
    return { kind, current: all.at(-1) ?? null, best: minOf(all) };
  });
  return { count: solves.length, finished: finishedTimes.length, mean, deviation, lines };
}

/** The solves (by index) that set a new best single, oldest first. */
export function personalBests(solves: readonly TimedSolve[]): number[] {
  const out: number[] = [];
  let best = DNF;
  solves.forEach((s, i) => {
    const t = effectiveMs(s);
    if (t < best) {
      best = t;
      out.push(i);
    }
  });
  return out;
}
