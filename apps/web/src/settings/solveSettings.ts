/**
 * Settings for solving, saved on this device (like the cube settings).
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { MethodId } from "@solvepath/solvers";

export const METHODS: readonly MethodId[] = ["beginner", "cfop2", "cfop", "roux", "zz", "shortest"];
export const CROSS_CHOICES = ["white", "any"] as const;
export type CrossChoice = (typeof CROSS_CHOICES)[number];

export interface SolveSettings {
  method: MethodId;
  /** CFOP: build the cross on white, or on whichever color is quickest. */
  cross: CrossChoice;
  setMethod: (method: MethodId) => void;
  setCross: (cross: CrossChoice) => void;
}

export const useSolveSettings = create<SolveSettings>()(
  persist(
    (set) => ({
      method: "beginner",
      cross: "white",
      setMethod: (method) => set({ method }),
      setCross: (cross) => set({ cross }),
    }),
    {
      name: "solvepath.solve",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ method: s.method, cross: s.cross }),
      // Ignore anything saved that we don't know.
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<SolveSettings>;
        return {
          ...current,
          ...(METHODS.includes(s.method as MethodId) ? { method: s.method as MethodId } : {}),
          ...(CROSS_CHOICES.includes(s.cross as CrossChoice)
            ? { cross: s.cross as CrossChoice }
            : {}),
        };
      },
    },
  ),
);
