import { resolveTheme, useAppearance } from "./appearance";
import type { ThemeTokens } from "./tokens";

/** The current theme's colors, for things CSS can't reach (like the 3D cube). */
export function useThemeTokens(): ThemeTokens {
  const theme = useAppearance((s) => s.theme);
  const customColor = useAppearance((s) => s.customColor);
  return resolveTheme(theme, customColor).tokens;
}
