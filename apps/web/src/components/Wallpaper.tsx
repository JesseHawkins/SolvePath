/**
 * The wallpaper behind every page (theme/wallpapers.ts), with the theme's wash under it.
 * Your cube draws the Solve page's cube, so it changes as that cube does.
 */
import { useMemo } from "react";
import { applyMoves, facelets, parseAlg, solvedState } from "@solvepath/cube-core";
import { resolveTheme, useAppearance } from "../theme/appearance";
import { wallpaper, wallpaperCss, type WallpaperId } from "../theme/wallpapers";
import { useActiveProfile } from "../settings/profiles";
import { useSavedCube } from "../solver/savedCube";

/** The 27 sticker colors seen on the Solve cube (top, right, front). */
function useCubeColors(enabled: boolean): string[] | undefined {
  const moves = useSavedCube((s) => s.moves);
  const profile = useActiveProfile();
  return useMemo(() => {
    if (!enabled) return undefined;
    let state = solvedState();
    try {
      state = applyMoves(state, parseAlg(moves));
    } catch {
      // A saved cube that doesn't read back is drawn solved.
    }
    return facelets(state)
      .slice(0, 27)
      .map((face) => profile.displayColors[profile.scheme[face]]);
  }, [enabled, moves, profile]);
}

/** The CSS background for a wallpaper in the current theme (with the theme's wash under it). */
export function useWallpaperStyle(id: WallpaperId) {
  const theme = useAppearance((s) => s.theme);
  const customColor = useAppearance((s) => s.customColor);
  const seed = useAppearance((s) => s.seed);
  const cube = useCubeColors(id === "your-cube");
  return useMemo(() => {
    const { tokens, effects } = resolveTheme(theme, customColor);
    const paper = wallpaper(id, {
      ink: effects.ink,
      strength: effects.inkStrength,
      accent: tokens.accent,
      seed,
      ...(cube ? { cube } : {}),
    });
    const css = wallpaperCss(paper);
    return {
      backgroundImage: `${css.backgroundImage}, var(--sp-wash)`,
      backgroundRepeat: `${css.backgroundRepeat}, no-repeat`,
      backgroundSize: `${css.backgroundSize}, cover`,
    };
  }, [theme, customColor, id, seed, cube]);
}

export function Wallpaper() {
  const id = useAppearance((s) => s.wallpaper);
  const style = useWallpaperStyle(id);
  return (
    <div
      aria-hidden="true"
      data-testid="wallpaper"
      data-wallpaper={id}
      className="pointer-events-none fixed inset-0 -z-10"
      style={style}
    />
  );
}
