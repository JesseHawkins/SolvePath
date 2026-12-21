/**
 * The Solve page's cube, remembered on this device until the user changes it
 * (Scramble, Reset, a new scan, typed moves, or turns). It's kept as moves
 * from a solved cube, so it always comes from solved by real moves. The
 * follow-along (plan and how far along) is remembered too.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  ALL_MOVES,
  applyMoves,
  FACES,
  formatAlg,
  movesEqual,
  parseAlg,
  solvedState,
  statesEqual,
  type CubeState,
  type Move,
} from "@solvepath/cube-core";
import { mergeTurns, type GoalId, type SolvePlan } from "@solvepath/solvers";
import { stateAfter, stepsOf } from "./follow";

export interface SavedFollow {
  /** Moves from solved to the cube the plan starts from. */
  start: string;
  plan: SolvePlan;
  cursor: number;
}

/** A practice position on the cube (PLAN.md 7.4), and the moves that make it. */
export interface SavedPractice {
  id: string;
  setup: string;
}

interface SavedCube {
  /** Moves from solved to the cube now. */
  moves: string;
  /** The practice position loaded, while the cube is it (or on its way there). */
  practice: SavedPractice | null;
  /** The moves a scan loaded, while the cube hasn't changed since. */
  fromScan: string | null;
  follow: SavedFollow | null;
  setMoves: (moves: readonly Move[]) => void;
  loadScan: (text: string) => void;
  loadPractice: (id: string, setup: string) => void;
  setFollow: (follow: SavedFollow | null) => void;
  setCursor: (cursor: number) => void;
}

/** The goal a saved plan was made for (a different goal starts over). */
export const followGoal = (f: SavedFollow | null): GoalId | null => f?.plan.goal ?? null;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isMove = (v: unknown) => isObject(v) && ALL_MOVES.some((m) => movesEqual(m, v as never));

function isPlan(v: unknown): v is SolvePlan {
  if (!isObject(v) || !isObject(v.hold) || !Array.isArray(v.stages)) return false;
  const faces: readonly unknown[] = FACES;
  return (
    typeof v.method === "string" &&
    typeof v.goal === "string" &&
    typeof v.totalMoves === "number" &&
    faces.includes(v.hold.up) &&
    faces.includes(v.hold.front) &&
    v.stages.length > 0 &&
    v.stages.every(
      (s: unknown) =>
        isObject(s) &&
        typeof s.kind === "string" &&
        (s.caseId === undefined || typeof s.caseId === "string") &&
        Array.isArray(s.moves) &&
        s.moves.every(isMove) &&
        Array.isArray(s.algIds) &&
        s.algIds.every((id) => typeof id === "string"),
    )
  );
}

/** A saved follow-along, or null if any part of it can't be used. */
function cleanFollow(v: unknown): SavedFollow | null {
  if (!isObject(v) || typeof v.start !== "string" || !isPlan(v.plan)) return null;
  const cursor = v.cursor;
  if (!Number.isInteger(cursor) || (cursor as number) < 0) return null;
  if ((cursor as number) > stepsOf(v.plan).length) return null;
  try {
    parseAlg(v.start);
  } catch {
    return null;
  }
  return { start: v.start, plan: v.plan, cursor: cursor as number };
}

/** True if the cube is where this follow-along left it. */
export function matchesCube(f: SavedFollow, cube: CubeState): boolean {
  const start = applyMoves(solvedState(), parseAlg(f.start));
  return statesEqual(stateAfter(start, f.plan, f.cursor), cube);
}

export const useSavedCube = create<SavedCube>()(
  persist(
    (set) => ({
      moves: "",
      fromScan: null,
      practice: null,
      follow: null,
      setMoves: (moves) =>
        set((s) => {
          const merged = mergeTurns(moves);
          const text = formatAlg(merged);
          return {
            moves: text,
            fromScan: s.fromScan === text ? s.fromScan : null,
            practice: s.practice && startsWith(s.practice.setup, merged) ? s.practice : null,
          };
        }),
      loadScan: (text) => {
        const clean = formatAlg(mergeTurns(parseAlg(text)));
        set({ moves: clean, fromScan: clean, practice: null, follow: null });
      },
      loadPractice: (id, setup) => {
        const clean = formatAlg(mergeTurns(parseAlg(setup)));
        set({ moves: clean, fromScan: null, practice: { id, setup: clean }, follow: null });
      },
      setFollow: (follow) => set({ follow }),
      setCursor: (cursor) => set((s) => (s.follow ? { follow: { ...s.follow, cursor } } : {})),
    }),
    {
      name: "solvepath.solve.cube",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        moves: s.moves,
        fromScan: s.fromScan,
        practice: s.practice,
        follow: s.follow,
      }),
      // Anything saved that doesn't read as moves is dropped. A plan is checked on its own,
      // so a bad one doesn't lose the cube.
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<SavedCube>;
        try {
          parseAlg(s.moves ?? "");
          const practice =
            s.practice && typeof s.practice.id === "string" && typeof s.practice.setup === "string"
              ? (parseAlg(s.practice.setup), s.practice)
              : null;
          return {
            ...current,
            moves: s.moves ?? "",
            fromScan: s.fromScan ?? null,
            practice,
            follow: cleanFollow(s.follow),
          };
        } catch {
          return current;
        }
      },
    },
  ),
);

/** True if `moves` are the first moves of `setup` (or all of it). */
function startsWith(setup: string, moves: readonly Move[]): boolean {
  const all = mergeTurns(parseAlg(setup));
  return moves.length <= all.length && moves.every((m, i) => movesEqual(m, all[i]!));
}
