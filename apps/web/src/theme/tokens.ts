/**
 * Theme tokens: every color in the app comes from here.
 *
 * Components never use raw colors. They use Tailwind classes like
 * `bg-surface` or `text-muted`, which point at CSS variables, which are
 * filled in from these tables. Switching themes just swaps the variables.
 *
 * `tokens.test.ts` checks that every theme meets WCAG 2.2 AA contrast, and that a custom
 * color (`custom.ts`) always does too.
 */

/** The themes you can pick. "custom" is worked out from a color you choose (`custom.ts`). */
export const THEME_IDS = [
  "blue-black",
  "graphite",
  "rainbow",
  "light",
  "high-contrast",
  "custom",
] as const;
export type ThemeId = (typeof THEME_IDS)[number];
/** The themes with fixed colors (every one but "custom"). */
export type FixedThemeId = Exclude<ThemeId, "custom">;
export const FIXED_THEME_IDS = THEME_IDS.filter((id): id is FixedThemeId => id !== "custom");
export const DEFAULT_THEME: ThemeId = "blue-black";

export interface ThemeTokens {
  /** Page background. */
  bg: string;
  /** Cards and panels. */
  surface: string;
  /** Raised controls on top of a surface (inputs, buttons at rest). */
  raised: string;
  /** Main text. */
  text: string;
  /** Secondary text (still has to be easy to read). */
  muted: string;
  /** Lines between things. Decorative, so no contrast rule. */
  border: string;
  /** Brand and main action color. */
  accent: string;
  /** Text drawn on top of the accent color. */
  onAccent: string;
  /** Keyboard focus ring. */
  focus: string;
  success: string;
  warning: string;
  danger: string;
}

/**
 * How a theme draws things beyond flat colors: the frosted cards, their shadow, the edges
 * on buttons and fields, the accent glow, the wash behind the page, and the wallpaper ink.
 * None of these carry text, so they have no contrast rule; text always sits on a token color.
 */
export interface ThemeEffects {
  /** How solid the frosted cards are (0 to 1). 1 means no glass at all. */
  glass: number;
  /** Card shadow (a CSS box-shadow). */
  cardShadow: string;
  /** Card edge color (a CSS color, may be see-through). */
  cardEdge: string;
  /** The 2 px edge on buttons and fields. */
  line: string;
  /** The 2 px edge on accent buttons. */
  accentLine: string;
  /** The glow around accent buttons ("none" for none). */
  glow: string;
  /** A small glow for little accent things (the current move, progress bars). */
  glowSmall: string;
  /** Painted behind the whole page, under the wallpaper (a CSS background-image). */
  wash: string;
  /** The wallpaper's line color. */
  ink: string;
  /** How strong the wallpaper is (1 is normal). */
  inkStrength: number;
  /** "light" or "dark", for the browser's own controls. */
  scheme: "light" | "dark";
}

const DARK_STATUS = { focus: "#ffd166", success: "#4ade80", warning: "#fbbf24", danger: "#f87171" };
const SKY = "#3dd5ff";

export const THEMES: Record<FixedThemeId, ThemeTokens> = {
  "blue-black": {
    bg: "#0b0d12",
    surface: "#151922",
    raised: "#1e2430",
    text: "#f3f5f9",
    muted: "#aeb8c8",
    border: "#2c3442",
    accent: SKY,
    onAccent: "#00222c",
    ...DARK_STATUS,
  },
  graphite: {
    bg: "#0d0e10",
    surface: "#16171a",
    raised: "#222428",
    text: "#f2f3f5",
    muted: "#aab0b9",
    border: "#2f3237",
    accent: SKY,
    onAccent: "#00222c",
    ...DARK_STATUS,
  },
  rainbow: {
    bg: "#0d0e16",
    surface: "#171a26",
    raised: "#212639",
    text: "#f4f4fa",
    muted: "#b6bacf",
    border: "#30364c",
    accent: SKY,
    onAccent: "#00222c",
    ...DARK_STATUS,
  },
  light: {
    bg: "#f4f6fa",
    surface: "#ffffff",
    raised: "#eaeef5",
    text: "#10141c",
    muted: "#4a5466",
    border: "#c9d1de",
    accent: "#00617f",
    onAccent: "#ffffff",
    focus: "#a34a00",
    success: "#15803d",
    warning: "#8a5300",
    danger: "#b91c1c",
  },
  "high-contrast": {
    bg: "#000000",
    surface: "#000000",
    raised: "#141414",
    text: "#ffffff",
    muted: "#e6e6e6",
    border: "#ffffff",
    accent: "#ffd400",
    onAccent: "#000000",
    focus: "#00e5ff",
    success: "#5cff8d",
    warning: "#ffd400",
    danger: "#ff7a7a",
  },
};

const DARK_EFFECTS: ThemeEffects = {
  glass: 0.7,
  cardShadow:
    "0 28px 60px rgba(0,0,0,0.55), 0 8px 18px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.4)",
  cardEdge: "rgba(255,255,255,0.08)",
  line: "rgba(255,255,255,0.2)",
  accentLine: "#a6efff",
  glow: "0 0 0 1px rgba(61,213,255,0.45), 0 3px 14px rgba(61,213,255,0.3)",
  glowSmall: "0 0 10px rgba(61,213,255,0.45)",
  wash: "none",
  ink: "#ffffff",
  inkStrength: 1,
  scheme: "dark",
};

/** The soft rainbow: a dark rainbow wash over the whole page (owner's pick, round 2). */
export const RAINBOW_WASH =
  "linear-gradient(125deg, hsl(205 55% 11%) 0%, hsl(265 45% 13%) 28%, hsl(325 45% 12%) 52%, hsl(25 45% 11%) 76%, hsl(160 45% 10%) 100%)";

export const EFFECTS: Record<FixedThemeId, ThemeEffects> = {
  "blue-black": DARK_EFFECTS,
  graphite: DARK_EFFECTS,
  rainbow: { ...DARK_EFFECTS, wash: RAINBOW_WASH },
  light: {
    glass: 0.75,
    cardShadow:
      "0 18px 40px rgba(16,20,28,0.12), 0 4px 10px rgba(16,20,28,0.08), inset 0 1px 0 rgba(255,255,255,0.9)",
    cardEdge: "rgba(16,20,28,0.1)",
    line: "rgba(16,20,28,0.22)",
    accentLine: "#004a61",
    glow: "0 0 0 1px rgba(0,97,127,0.3), 0 3px 12px rgba(0,97,127,0.25)",
    glowSmall: "0 0 8px rgba(0,97,127,0.35)",
    wash: "none",
    ink: "#000000",
    inkStrength: 0.8,
    scheme: "light",
  },
  // High contrast: solid cards, white edges, no glow, a fainter wallpaper.
  "high-contrast": {
    glass: 1,
    cardShadow: "none",
    cardEdge: "#ffffff",
    line: "#ffffff",
    accentLine: "#ffffff",
    glow: "none",
    glowSmall: "none",
    wash: "none",
    ink: "#ffffff",
    inkStrength: 0.6,
    scheme: "dark",
  },
};

/** The CSS variables for one theme, as `--sp-name:value;` pairs. */
export function themeVariables(tokens: ThemeTokens, effects: ThemeEffects): string {
  const colors = Object.entries(tokens).map(([name, value]) => `--sp-${name}:${value};`);
  const fx = [
    `--sp-glass:${Math.round(effects.glass * 100)}%;`,
    `--sp-card-shadow:${effects.cardShadow};`,
    `--sp-card-edge:${effects.cardEdge};`,
    `--sp-line:${effects.line};`,
    `--sp-accent-line:${effects.accentLine};`,
    `--sp-glow:${effects.glow};`,
    `--sp-glow-small:${effects.glowSmall};`,
    `--sp-wash:${effects.wash};`,
    `color-scheme:${effects.scheme};`,
  ];
  return [...colors, ...fx].join("");
}

/** Builds the CSS that defines every fixed theme's variables. */
export function themeStylesheet(): string {
  return FIXED_THEME_IDS.map(
    (id) => `[data-theme="${id}"]{${themeVariables(THEMES[id], EFFECTS[id])}}`,
  ).join("\n");
}

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && (THEME_IDS as readonly string[]).includes(value);
}

/**
 * Colors for the lesson scenes (how-to pictures with the 3D cube): a cartoon hand, a
 * phone, and a soft, out-of-focus room behind them. The same in every theme, like the
 * cube: they're a picture of real things.
 */
export const LESSON_DRAWING = {
  skin: "#e9b48f",
  sleeve: "#3d6fb6",
  phoneBody: "#1c1f26",
  phoneScreen: "#0f141c",
  phoneGuide: "#ffffff",
  phoneLens: "#05070a",
  /** The room: top and bottom of the wall, and the blurred lights in it. */
  roomTop: "#3a3128",
  roomBottom: "#15130f",
  roomLights: ["#ffcf8a", "#ffe6bf", "#9fd3e6", "#ffb36b", "#fff4e0", "#c9b8ff"],
} as const;

/**
 * Colors drawn on the 3D cube itself, the same in every theme (the cube is
 * a real object, not part of the page). The sticker colors come from the
 * cube's color profile; these are everything else.
 */
export const CUBE_DRAWING = {
  /** Mark colors: bright, and far from every usual sticker color. */
  marks: {
    pink: "#ff3fb4",
    teal: "#00d1c1",
    violet: "#9a6bff",
    black: "#111111",
  },
  /** The dark edge around a mark, so it shows on any sticker. */
  markEdge: "#000000",
  /** The light edge around a black mark. */
  markEdgeLight: "#ffffff",
  whiteCore: "#ecebe6",
  glass: "#cfe6ff",
  glassEdge: "#ffffff",
  wire: "#9aa6b8",
  uvBody: "#06060a",
  uvEdge: "#7a3cff",
  /** Stickers a case picture leaves out (the sides in an OLL picture). */
  ignored: "#4a4f5c",
} as const;

/** The usual sticker colors, for drawings of a plain cube (wallpapers, mosaics). */
export const PLAIN_STICKERS = {
  W: "#f4f4f2",
  Y: "#ffd400",
  G: "#00a35a",
  B: "#1f5fe0",
  R: "#d8262a",
  O: "#ff7d14",
} as const;
