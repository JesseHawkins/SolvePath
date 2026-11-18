/**
 * The "Shortest found" solver (PLAN.md 6.2): Kociemba's two-phase search
 * (vendored min2phase). It finds a solution of at most 21 moves at once,
 * then keeps looking for shorter ones until the time is up, and returns
 * the best it found. It is not proven optimal, so the app says "Shortest
 * found", never "optimal".
 */
import {
  CENTER_STICKERS,
  FACES,
  faceletString,
  isIdentity,
  parseAlg,
  type CubeState,
  type Move,
} from "@solvepath/cube-core";
import min2phase from "../vendor/min2phase/min2phase.js";
import { now } from "./clock";

/** Most moves a first answer can have (every cube can be solved in 20; the search allows 21). */
const MAX_DEPTH = 21;
/** Searches this many phase-2 tries between clock checks. */
const CHUNK = 1000;

let ready = false;

/** Builds the search tables (about 130 ms on a desktop). Safe to call more than once. */
export function initShortest(): void {
  if (ready) return;
  min2phase.initFull();
  ready = true;
}

export interface ShortestOptions {
  /** How long to keep looking for shorter answers, in milliseconds. */
  timeMs: number;
  /** For tests: the clock. */
  now?: () => number;
}

/**
 * Moves that solve `state`. The state must have its centers home (use
 * asSeen() first); the moves are face turns only.
 */
export function shortestSolution(state: CubeState, options: ShortestOptions): Move[] {
  for (const f of FACES) {
    if (state[CENTER_STICKERS[f]] !== CENTER_STICKERS[f]) {
      throw new Error("shortestSolution needs the centers home: use asSeen() first.");
    }
  }
  if (isIdentity(state)) return [];
  initShortest();
  const clock = options.now ?? now;
  const start = clock();
  const search = new min2phase.Search();
  let best = search.solution(faceletString(state), MAX_DEPTH, 1e9, 0, 0);
  if (best.startsWith("Error")) throw new Error(`The two-phase search failed (${best}).`);
  while (clock() - start < options.timeMs) {
    const shorter = search.next(CHUNK, 0, 0);
    if (shorter === "Error 8") continue; // Nothing yet: keep looking.
    if (shorter.startsWith("Error")) break; // Searched everything it can.
    best = shorter;
  }
  return parseAlg(best);
}
