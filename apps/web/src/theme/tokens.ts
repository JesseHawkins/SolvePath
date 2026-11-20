/**
 * Theme tokens: every color in the app comes from here.
 *
 * Components never use raw colors. They use Tailwind classes like
 * `bg-surface` or `text-muted`, which point at CSS variables, which are
 * filled in from these tables. Switching themes just swaps the variables.
 *
 * `tokens.test.ts` checks that every theme meets WCAG 2.2 AA contrast.
 */

export const THEME_IDS = ["dark", "light", "high-contrast"] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export const DEFAULT_THEME: ThemeId = "dark";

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

export const THEMES: Record<ThemeId, ThemeTokens> = {
  dark: {
    bg: "#0b0d12",
    surface: "#151922",
    raised: "#1e2430",
    text: "#f3f5f9",
    muted: "#aeb8c8",
    border: "#2c3442",
    accent: "#5eb1ff",
    onAccent: "#06121f",
    focus: "#ffd166",
    success: "#4ade80",
    warning: "#fbbf24",
    danger: "#f87171",
  },
  light: {
    bg: "#f7f8fb",
    surface: "#ffffff",
    raised: "#eef1f6",
    text: "#10141c",
    muted: "#4a5466",
    border: "#c9d1de",
    accent: "#0b63c4",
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

/** Builds the CSS that defines every theme's variables. */
export function themeStylesheet(): string {
  return THEME_IDS.map((id) => {
    const vars = Object.entries(THEMES[id])
      .map(([name, value]) => `--sp-${name}:${value};`)
      .join("");
    return `[data-theme="${id}"]{${vars}color-scheme:${id === "light" ? "light" : "dark"};}`;
  }).join("\n");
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
