/**
 * Settings for the virtual cube, saved on this device.
 *
 * Kept in localStorage for now, like the theme. Player profiles (M9) will
 * move them into each player's settings.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { ARROW_STYLES, type ArrowStyle } from "../cube3d/arrow";

/** How the 3D cube is drawn. */
export const CUBE_LOOKS = [
  "standard",
  "white-core",
  "no-core",
  "glass",
  "wireframe",
  "uv",
] as const;
export type CubeLook = (typeof CUBE_LOOKS)[number];

export interface CubeSettings {
  look: CubeLook;
  setLook: (look: CubeLook) => void;
  /** "section": straight arrows on the part that moves. "face": circles on the face that turns. */
  arrowStyle: ArrowStyle;
  setArrowStyle: (style: ArrowStyle) => void;
}

export const useCubeSettings = create<CubeSettings>()(
  persist(
    (set) => ({
      arrowStyle: "section",
      setArrowStyle: (arrowStyle) => set({ arrowStyle }),
      look: "standard",
      setLook: (look) => set({ look }),
    }),
    {
      name: "solvepath.cube",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ arrowStyle: s.arrowStyle, look: s.look }),
      // Ignore anything saved that isn't a choice we know.
      merge: (saved, current) => {
        const s = saved as Partial<CubeSettings> | undefined;
        return {
          ...current,
          arrowStyle: ARROW_STYLES.includes(s?.arrowStyle as ArrowStyle)
            ? (s!.arrowStyle as ArrowStyle)
            : current.arrowStyle,
          look: CUBE_LOOKS.includes(s?.look as CubeLook) ? (s!.look as CubeLook) : current.look,
        };
      },
    },
  ),
);
