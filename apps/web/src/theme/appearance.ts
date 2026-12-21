/**
 * How the app looks: the theme (or a custom color) and the wallpaper. Saved on this device,
 * like the cube settings. Player profiles (M9) will move it into each player's settings.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { DEFAULT_CUSTOM_COLOR, deriveTheme, normalizeHex } from "./custom";
import {
  DEFAULT_THEME,
  EFFECTS,
  isThemeId,
  THEMES,
  themeStylesheet,
  themeVariables,
  type ThemeEffects,
  type ThemeId,
  type ThemeTokens,
} from "./tokens";
import { DEFAULT_WALLPAPER, isWallpaperId, type WallpaperId } from "./wallpapers";

/** Where the app used to keep the theme (moved into the appearance settings on first load). */
const OLD_THEME_KEY = "solvepath.theme";

export interface Appearance {
  theme: ThemeId;
  /** The base color for the Custom theme ("#rrggbb"). */
  customColor: string;
  wallpaper: WallpaperId;
  /** Picks the Random wallpaper's picture. */
  seed: number;
  setTheme: (theme: ThemeId) => void;
  /** Sets the custom color (and switches to Custom). Ignores anything that isn't a color. */
  setCustomColor: (color: string) => void;
  setWallpaper: (wallpaper: WallpaperId) => void;
  /** A new Random picture (and switches to Random). */
  shuffle: () => void;
}

function oldTheme(): ThemeId | null {
  try {
    const saved = localStorage.getItem(OLD_THEME_KEY);
    if (saved === "dark") return "blue-black";
    return isThemeId(saved) ? saved : null;
  } catch {
    return null;
  }
}

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export const useAppearance = create<Appearance>()(
  persist(
    (set) => ({
      theme: oldTheme() ?? DEFAULT_THEME,
      customColor: DEFAULT_CUSTOM_COLOR,
      wallpaper: DEFAULT_WALLPAPER,
      seed: 7,
      setTheme: (theme) => set({ theme }),
      setCustomColor: (color) => {
        const clean = normalizeHex(color);
        if (clean) set({ customColor: clean, theme: "custom" });
      },
      setWallpaper: (wallpaper) => set({ wallpaper }),
      shuffle: () => set({ seed: newSeed(), wallpaper: "random" }),
    }),
    {
      name: "solvepath.appearance",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        theme: s.theme,
        customColor: s.customColor,
        wallpaper: s.wallpaper,
        seed: s.seed,
      }),
      // Ignore anything saved that isn't a choice we know.
      merge: (saved, current) => {
        const s = saved as Partial<Appearance> | undefined;
        return {
          ...current,
          theme: isThemeId(s?.theme) ? s.theme : current.theme,
          customColor: normalizeHex(String(s?.customColor ?? "")) ?? current.customColor,
          wallpaper: isWallpaperId(s?.wallpaper) ? s.wallpaper : current.wallpaper,
          seed:
            typeof s?.seed === "number" && Number.isInteger(s.seed) && s.seed >= 0
              ? s.seed
              : current.seed,
        };
      },
    },
  ),
);

/** The colors and effects for a theme choice. */
export function resolveTheme(
  theme: ThemeId,
  customColor: string,
): { tokens: ThemeTokens; effects: ThemeEffects } {
  if (theme === "custom") return deriveTheme(customColor);
  return { tokens: THEMES[theme], effects: EFFECTS[theme] };
}

/** Adds the fixed themes' variables to the page. Call once, before the first render. */
export function installThemeStylesheet(): void {
  const style = document.createElement("style");
  style.dataset.solvepath = "theme";
  style.textContent = themeStylesheet();
  document.head.append(style);
}

const CUSTOM_STYLE_ID = "solvepath-custom-theme";

/** Puts the chosen theme on the page (a custom color gets its own variables). */
export function applyAppearance(a: Pick<Appearance, "theme" | "customColor">): void {
  const root = document.documentElement;
  root.dataset.theme = a.theme;
  let style = document.getElementById(CUSTOM_STYLE_ID);
  if (a.theme === "custom") {
    if (!style) {
      style = document.createElement("style");
      style.id = CUSTOM_STYLE_ID;
      document.head.append(style);
    }
    const { tokens, effects } = deriveTheme(a.customColor);
    style.textContent = `[data-theme="custom"]{${themeVariables(tokens, effects)}}`;
  } else {
    style?.remove();
  }
}

/** Applies the saved appearance now, and again whenever it changes. */
export function startAppearance(): void {
  installThemeStylesheet();
  applyAppearance(useAppearance.getState());
  useAppearance.subscribe((a) => applyAppearance(a));
}
