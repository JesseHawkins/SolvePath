/**
 * Small Learning Center choices, saved on this device: your preferred algorithm for each
 * case ("My algorithms"), how often you've done each algorithm in a guided solve, how many
 * patterns you've made, and which Coach tips you saw last.
 */
import { caseById } from "@solvepath/algs";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface LearnPrefs {
  /** Case id → the moves you picked (always one of the case's checked algorithms). */
  preferred: Record<string, string>;
  /** Algorithm or case id → times done in a guided solve. */
  runs: Record<string, number>;
  patternsMade: number;
  /** The Coach's tips shown last time (so they take turns). */
  coachShown: string[];
  prefer: (caseId: string, moves: string | null) => void;
  ran: (ids: readonly string[]) => void;
  madePattern: () => void;
  showedCoach: (rules: readonly string[]) => void;
}

/** Only keeps a preference that is one of the case's own checked algorithms. */
export function cleanPreferred(saved: unknown): Record<string, string> {
  if (typeof saved !== "object" || saved === null) return {};
  const out: Record<string, string> = {};
  for (const [id, moves] of Object.entries(saved as Record<string, unknown>)) {
    const entry = caseById(id);
    if (entry && typeof moves === "string" && entry.algs.some((a) => a.moves === moves)) {
      out[id] = moves;
    }
  }
  return out;
}

const counts = (saved: unknown): Record<string, number> =>
  Object.fromEntries(
    Object.entries(typeof saved === "object" && saved !== null ? saved : {}).filter(
      ([, n]) => typeof n === "number" && Number.isInteger(n) && n >= 0,
    ),
  );

export const useLearnPrefs = create<LearnPrefs>()(
  persist(
    (set) => ({
      preferred: {},
      runs: {},
      patternsMade: 0,
      coachShown: [],
      prefer: (caseId, moves) =>
        set((s) => {
          const next = { ...s.preferred };
          if (moves === null) delete next[caseId];
          else next[caseId] = moves;
          return { preferred: cleanPreferred(next) };
        }),
      ran: (ids) =>
        set((s) => {
          const runs = { ...s.runs };
          for (const id of ids) runs[id] = (runs[id] ?? 0) + 1;
          return { runs };
        }),
      madePattern: () => set((s) => ({ patternsMade: s.patternsMade + 1 })),
      showedCoach: (rules) => set({ coachShown: [...rules] }),
    }),
    {
      name: "solvepath.learn",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        preferred: s.preferred,
        runs: s.runs,
        patternsMade: s.patternsMade,
        coachShown: s.coachShown,
      }),
      merge: (saved, current) => {
        const s = (saved ?? {}) as Record<string, unknown>;
        return {
          ...current,
          preferred: cleanPreferred(s.preferred),
          runs: counts(s.runs),
          patternsMade:
            typeof s.patternsMade === "number" && s.patternsMade >= 0 ? s.patternsMade : 0,
          coachShown: Array.isArray(s.coachShown)
            ? s.coachShown.filter((r): r is string => typeof r === "string")
            : [],
        };
      },
    },
  ),
);
