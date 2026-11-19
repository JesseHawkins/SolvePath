/**
 * Sticker colors, color schemes, and cube profiles.
 *
 * A color scheme says which color belongs on each face of a solved cube.
 * Most cubes use the "Western" scheme below, but a cube profile can change
 * it (some cubes swap colors, and stickerless cubes often use different
 * shades). Faces stay logical everywhere else in cube-core; only this file
 * knows about colors.
 */
import { FACES, OPPOSITE_FACE, type Face } from "./faces";

export const STICKER_COLORS = ["white", "yellow", "green", "blue", "red", "orange"] as const;
export type StickerColor = (typeof STICKER_COLORS)[number];

export type ColorScheme = Readonly<Record<Face, StickerColor>>;

/** White top, green front, red right. The most common scheme. */
export const WESTERN_SCHEME: ColorScheme = {
  U: "white",
  D: "yellow",
  F: "green",
  B: "blue",
  R: "red",
  L: "orange",
};

/** Colors for drawing the virtual cube. Picked to be easy to tell apart. */
export const DEFAULT_DISPLAY_COLORS: Readonly<Record<StickerColor, string>> = {
  white: "#f4f5f7",
  yellow: "#ffd500",
  green: "#00a651",
  blue: "#0062d6",
  red: "#d4202a",
  orange: "#ff7a00",
};

/** The plastic between stickers on the virtual cube. */
export const CUBE_BODY_COLOR = "#101114";

/**
 * Words for colors, for cubes whose colors aren't the usual six. The first six are the
 * usual ones (the color "slots" every profile has); the rest name other colors a cube
 * might really have. Each has a typical look, for picking the closest word automatically.
 */
export const COLOR_WORDS = [
  ...STICKER_COLORS,
  "pink",
  "purple",
  "black",
  "gray",
  "brown",
  "teal",
  "sky",
  "lime",
] as const;
export type ColorWord = (typeof COLOR_WORDS)[number];

export const COLOR_WORD_LOOKS: Readonly<Record<ColorWord, string>> = {
  ...DEFAULT_DISPLAY_COLORS,
  pink: "#ff6fb5",
  purple: "#7a3fd1",
  black: "#1e1e22",
  gray: "#8a8d93",
  brown: "#7b4a2a",
  teal: "#13a3a0",
  sky: "#5ec2ff",
  lime: "#9be03a",
};

/** A color as OKLab (lightness, green-red, blue-yellow), as the camera measured it. */
export type MeasuredColor = readonly [number, number, number];

export interface CubeProfile {
  /** Stable id, like "default" or a generated id for a user's cube. */
  readonly id: string;
  /** Name picked from a list (never typed), like "Speed cube" or "Big cube". */
  readonly name: string;
  readonly scheme: ColorScheme;
  /** How each color looks on the virtual cube. */
  readonly displayColors: Readonly<Record<StickerColor, string>>;
  /** Stickerless cubes have colored plastic instead of stickers (helps the camera, M2+). */
  readonly stickerless: boolean;
  /**
   * Each color as the camera saw it on this cube (M4), so later scans start from it.
   * Missing for the built-in standard profile.
   */
  readonly measured?: Readonly<Record<StickerColor, MeasuredColor>>;
  /** The word for each color, when they aren't the usual ones (a pink cube says "pink"). */
  readonly words?: Readonly<Record<StickerColor, ColorWord>>;
  /** Marking mode (M4): the color whose stickers carry a dot, so two alike colors can be told apart. */
  readonly marked?: StickerColor | null;
}

/** The word for one of a profile's colors. */
export function colorWord(profile: CubeProfile, color: StickerColor): ColorWord {
  return profile.words?.[color] ?? color;
}

/** The word for the color of a face under a profile (the face's color in a solved cube). */
export function faceWord(profile: CubeProfile, face: Face): ColorWord {
  return colorWord(profile, profile.scheme[face]);
}

export const DEFAULT_PROFILE: CubeProfile = {
  id: "default",
  name: "standard",
  scheme: WESTERN_SCHEME,
  displayColors: DEFAULT_DISPLAY_COLORS,
  stickerless: false,
};

export type SchemeProblem =
  | { kind: "repeated-color"; color: StickerColor }
  | { kind: "not-opposite"; color: StickerColor; expectedOpposite: StickerColor };

/**
 * A scheme must use each color once. We also check the usual pairs are on
 * opposite faces (white/yellow, green/blue, red/orange); a scheme that
 * breaks this is allowed but flagged, since it's almost always a mistake.
 */
export function checkScheme(scheme: ColorScheme): SchemeProblem[] {
  const problems: SchemeProblem[] = [];
  const seen = new Set<StickerColor>();
  for (const face of FACES) {
    const color = scheme[face];
    if (seen.has(color)) problems.push({ kind: "repeated-color", color });
    seen.add(color);
  }
  const pairs: [StickerColor, StickerColor][] = [
    ["white", "yellow"],
    ["green", "blue"],
    ["red", "orange"],
  ];
  for (const [a, b] of pairs) {
    const face = FACES.find((f) => scheme[f] === a);
    if (face && scheme[OPPOSITE_FACE[face]] !== b) {
      problems.push({ kind: "not-opposite", color: a, expectedOpposite: b });
    }
  }
  return problems;
}

/** The face a color belongs to under a scheme, or undefined if it's not in the scheme. */
export function faceForColor(scheme: ColorScheme, color: StickerColor): Face | undefined {
  return FACES.find((f) => scheme[f] === color);
}
