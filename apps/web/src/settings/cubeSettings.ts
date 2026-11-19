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

/** What the turn arrows are made of. */
export const ARROW_LOOKS = ["solid", "see-through", "inverted", "frosted", "rainbow"] as const;
export type ArrowLook = (typeof ARROW_LOOKS)[number];
/** How see-through the "see-through" arrows are: 0 solid, 1 invisible (kept between these). */
export const ARROW_CLEAR_RANGE = [0.15, 0.85] as const;

export interface CubeSettings {
  arrowLook: ArrowLook;
  setArrowLook: (look: ArrowLook) => void;
  arrowClear: number;
  setArrowClear: (clear: number) => void;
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
      arrowLook: "solid",
      setArrowLook: (arrowLook) => set({ arrowLook }),
      arrowClear: 0.5,
      setArrowClear: (clear) =>
        set({ arrowClear: Math.min(ARROW_CLEAR_RANGE[1], Math.max(ARROW_CLEAR_RANGE[0], clear)) }),
    }),
    {
      name: "solvepath.cube",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        arrowStyle: s.arrowStyle,
        look: s.look,
        arrowLook: s.arrowLook,
        arrowClear: s.arrowClear,
      }),
      // Ignore anything saved that isn't a choice we know.
      merge: (saved, current) => {
        const s = saved as Partial<CubeSettings> | undefined;
        return {
          ...current,
          arrowStyle: ARROW_STYLES.includes(s?.arrowStyle as ArrowStyle)
            ? (s!.arrowStyle as ArrowStyle)
            : current.arrowStyle,
          look: CUBE_LOOKS.includes(s?.look as CubeLook) ? (s!.look as CubeLook) : current.look,
          arrowLook: ARROW_LOOKS.includes(s?.arrowLook as ArrowLook)
            ? (s!.arrowLook as ArrowLook)
            : current.arrowLook,
          arrowClear:
            typeof s?.arrowClear === "number" &&
            s.arrowClear >= ARROW_CLEAR_RANGE[0] &&
            s.arrowClear <= ARROW_CLEAR_RANGE[1]
              ? s.arrowClear
              : current.arrowClear,
        };
      },
    },
  ),
);
