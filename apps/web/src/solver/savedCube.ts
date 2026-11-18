/**
 * The Solve page's cube, remembered on this device until the user changes it
 * (Scramble, Reset, a new scan, typed moves, or turns). It's kept as moves
 * from a solved cube, so it always comes from solved by real moves. The
 * follow-along (plan and how far along) is remembered too.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { formatAlg, parseAlg, type Move } from "@solvepath/cube-core";
import { mergeTurns, type GoalId, type SolvePlan } from "@solvepath/solvers";

export interface SavedFollow {
  /** Moves from solved to the cube the plan starts from. */
  start: string;
  plan: SolvePlan;
  cursor: number;
}

interface SavedCube {
  /** Moves from solved to the cube now. */
  moves: string;
  /** The moves a scan loaded, while the cube hasn't changed since. */
  fromScan: string | null;
  follow: SavedFollow | null;
  setMoves: (moves: readonly Move[]) => void;
  loadScan: (text: string) => void;
  setFollow: (follow: SavedFollow | null) => void;
  setCursor: (cursor: number) => void;
}

/** The goal a saved plan was made for (a different goal starts over). */
export const followGoal = (f: SavedFollow | null): GoalId | null => f?.plan.goal ?? null;

export const useSavedCube = create<SavedCube>()(
  persist(
    (set) => ({
      moves: "",
      fromScan: null,
      follow: null,
      setMoves: (moves) =>
        set((s) => {
          const text = formatAlg(mergeTurns(moves));
          return { moves: text, fromScan: s.fromScan === text ? s.fromScan : null };
        }),
      loadScan: (text) => {
        const clean = formatAlg(mergeTurns(parseAlg(text)));
        set({ moves: clean, fromScan: clean, follow: null });
      },
      setFollow: (follow) => set({ follow }),
      setCursor: (cursor) => set((s) => (s.follow ? { follow: { ...s.follow, cursor } } : {})),
    }),
    {
      name: "solvepath.solve.cube",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ moves: s.moves, fromScan: s.fromScan, follow: s.follow }),
      // Anything saved that doesn't read as moves is dropped.
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<SavedCube>;
        try {
          parseAlg(s.moves ?? "");
          if (s.follow) parseAlg(s.follow.start);
          return {
            ...current,
            moves: s.moves ?? "",
            fromScan: s.fromScan ?? null,
            follow: s.follow ?? null,
          };
        } catch {
          return current;
        }
      },
    },
  ),
);
