/**
 * The trip from the Solve page to a rescan and back (spec 5.3). The Solve page says
 * what it expects; the Scan page or Type it in sends back what the real cube is, as
 * moves from a solved cube (Rule 3). Kept for this tab only (sessionStorage), so a
 * reload on the way doesn't lose it, and a new tab starts clean.
 */
import type { SourceKind } from "@solvepath/sources";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface RescanReading {
  /** Tells one reading from the next (a page may be drawn more than once). */
  id: string;
  source: SourceKind;
  /** Moves from solved to the real cube (held the usual way). */
  setup: string;
  sure: boolean;
}

interface RescanInbox {
  /** Moves from solved to the cube the Solve page expects now (null: no rescan asked for). */
  expected: string | null;
  /** Where to go back to (the Solve page, with its goal). */
  returnTo: string;
  reading: RescanReading | null;
  ask: (expected: string, returnTo: string) => void;
  deliver: (reading: Omit<RescanReading, "id">) => void;
  /** Done with the reading (the Solve page has shown what it found). */
  clear: () => void;
}

export const useRescanInbox = create<RescanInbox>()(
  persist(
    (set) => ({
      expected: null,
      returnTo: "/solve",
      reading: null,
      ask: (expected, returnTo) => set({ expected, returnTo, reading: null }),
      deliver: (reading) =>
        set({
          reading: { ...reading, id: `${Date.now()}-${Math.random().toString(36).slice(2)}` },
        }),
      clear: () => set({ expected: null, reading: null }),
    }),
    {
      name: "solvepath.solve.rescan",
      version: 1,
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ expected: s.expected, returnTo: s.returnTo, reading: s.reading }),
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<RescanInbox>;
        const reading = s.reading;
        const ok =
          reading === null ||
          reading === undefined ||
          (typeof reading.id === "string" &&
            typeof reading.setup === "string" &&
            typeof reading.sure === "boolean");
        return {
          ...current,
          expected: typeof s.expected === "string" ? s.expected : null,
          // Only a path in this app (never a link somewhere else).
          returnTo:
            typeof s.returnTo === "string" && s.returnTo.startsWith("/solve")
              ? s.returnTo
              : "/solve",
          reading: ok ? (reading ?? null) : null,
        };
      },
    },
  ),
);
