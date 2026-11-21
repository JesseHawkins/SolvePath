/**
 * The Custom theme: every color worked out from one base color the player picks (a color
 * picker or a hex code). Text must always stay readable, so if the base color is in the
 * middle (too light for white text, too dark for black), it's darkened or lightened until
 * every pair `tokens.test.ts` checks passes WCAG AA.
 */
import { contrastRatio, relativeLuminance } from "./contrast";
import { EFFECTS, THEMES, type ThemeEffects, type ThemeTokens } from "./tokens";

/** The base color used when nothing (or something broken) is saved. */
export const DEFAULT_CUSTOM_COLOR = "#3b1f5c";

/** "#abc", "abc", "#AABBCC", or "aabbcc" to "#aabbcc"; anything else to null. */
export function normalizeHex(input: string): string | null {
  const raw = input.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{6}$/.test(raw)) return `#${raw}`;
  if (/^[0-9a-f]{3}$/.test(raw)) return `#${[...raw].map((c) => c + c).join("")}`;
  return null;
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b]
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** Mix a toward b: t = 0 is a, t = 1 is b. */
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

/** The pairs that must be readable (the same list `tokens.test.ts` checks). */
export const TEXT_PAIRS: [keyof ThemeTokens, keyof ThemeTokens, number][] = [
  ["text", "bg", 4.5],
  ["text", "surface", 4.5],
  ["text", "raised", 4.5],
  ["muted", "bg", 4.5],
  ["muted", "surface", 4.5],
  ["muted", "raised", 4.5],
  ["onAccent", "accent", 4.5],
  ["accent", "bg", 4.5],
  ["accent", "surface", 4.5],
  ["success", "surface", 4.5],
  ["warning", "surface", 4.5],
  ["danger", "surface", 4.5],
];
export const UI_PAIRS: [keyof ThemeTokens, keyof ThemeTokens, number][] = [
  ["focus", "bg", 3],
  ["focus", "surface", 3],
  ["focus", "raised", 3],
  ["accent", "raised", 3],
];

export function readable(tokens: ThemeTokens): boolean {
  return [...TEXT_PAIRS, ...UI_PAIRS].every(
    ([fg, bg, min]) => contrastRatio(tokens[fg], tokens[bg]) >= min,
  );
}

function build(bg: string, dark: boolean): ThemeTokens {
  const base = dark ? THEMES["blue-black"] : THEMES.light;
  const surface = dark ? mix(bg, "#ffffff", 0.06) : mix(bg, "#ffffff", 0.6);
  const raised = dark ? mix(bg, "#ffffff", 0.12) : mix(bg, "#000000", 0.05);
  const text = dark ? "#f3f5f9" : "#10141c";
  // Muted text: the base color pulled toward the text color, just far enough to read.
  let muted = text;
  for (let t = 0.5; t <= 1; t += 0.02) {
    const m = mix(raised, text, t);
    if ([bg, surface, raised].every((c) => contrastRatio(m, c) >= 4.6)) {
      muted = m;
      break;
    }
  }
  // Status colors: pulled toward the text color until they read on the cards.
  const status = (color: string) => {
    for (let t = 0; t <= 1; t += 0.05) {
      const c = mix(color, text, t);
      if (contrastRatio(c, surface) >= 4.6) return c;
    }
    return text;
  };
  return {
    ...base,
    bg,
    surface,
    raised,
    text,
    muted,
    border: mix(surface, text, 0.18),
    success: status(base.success),
    warning: status(base.warning),
    danger: status(base.danger),
  };
}

/** The theme for a base color. Always readable (a mid color is darkened or lightened). */
export function deriveTheme(color: string): { tokens: ThemeTokens; effects: ThemeEffects } {
  const start = normalizeHex(color) ?? DEFAULT_CUSTOM_COLOR;
  // Dark or light: whichever text color reads better on the color as picked.
  const dark = contrastRatio("#f3f5f9", start) >= contrastRatio("#10141c", start);
  const toward = dark ? "#000000" : "#ffffff";
  let tokens = build(start, dark);
  for (let step = 1; !readable(tokens) && step <= 50; step++) {
    tokens = build(mix(start, toward, step * 0.02), dark);
  }
  const effects = dark ? EFFECTS["blue-black"] : EFFECTS.light;
  return { tokens, effects: { ...effects, ink: dark ? "#ffffff" : "#000000" } };
}

/** True if the color had to be changed to keep text readable. */
export function wasAdjusted(color: string): boolean {
  const start = normalizeHex(color);
  return start !== null && deriveTheme(start).tokens.bg !== start;
}

/** For the picker's note: is the picked color light or dark? */
export function isLight(color: string): boolean {
  return relativeLuminance(normalizeHex(color) ?? DEFAULT_CUSTOM_COLOR) > 0.18;
}
