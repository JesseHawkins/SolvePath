/**
 * The last cube read by the Scan Lab, so the Solve page can use it. Kept in
 * memory only: it's gone when the page is closed.
 */
import { create } from "zustand";
import type { CubeState } from "@solvepath/cube-core";

interface ScannedCube {
  state: CubeState | null;
  set: (state: CubeState) => void;
}

export const useScannedCube = create<ScannedCube>()((set) => ({
  state: null,
  set: (state) => set({ state }),
}));
