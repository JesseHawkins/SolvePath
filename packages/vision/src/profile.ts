/**
 * Cube profiles from scans (M4, PLAN.md 5.6 item 7).
 *
 * A scan reads six colors and says which face each center is on (as held).
 * A profile remembers those colors for one real cube, so:
 * - later scans of it compare against its own colors (a flipped camera is
 *   worked out from them, and a white balance can follow them);
 * - the virtual cube is drawn in its real colors, and the app's words use
 *   its color names ("pink on top");
 * - cubes whose colors aren't the usual six, or sit in another layout, work.
 *
 * The colors' layout is taken from the cube itself: a real cube's centers
 * never move relative to each other, so the scan's centers are a correct
 * layout. (The mirror image of a new color set can't be told apart by colors,
 * so for those the user answers one question first; see `mirrorAnswer`.)
 */
import {
  colorWord,
  COLOR_WORD_LOOKS,
  COLOR_WORDS,
  DEFAULT_PROFILE,
  FACES,
  STICKER_COLORS,
  type ColorWord,
  type CubeProfile,
  type CubeState,
  type Face,
  type MeasuredColor,
  type StickerColor,
} from "@solvepath/cube-core";
import { realCube } from "./check";
import { colorDistance, hexToOklab, oklabToHex, type Lab } from "./color";
import { assign } from "./hungarian";

/** Each of a profile's six colors as OKLab: as the camera saw them, or else their usual look. */
export function profileLooks(profile: CubeProfile): Record<StickerColor, Lab> {
  return Object.fromEntries(
    STICKER_COLORS.map((c) => {
      const m = profile.measured?.[c];
      return [c, m ? ([m[0], m[1], m[2]] as Lab) : hexToOklab(profile.displayColors[c])];
    }),
  ) as Record<StickerColor, Lab>;
}

/** Each face's color under a profile, for the scan's `knownColors`. */
export function knownColorsOf(profile: CubeProfile): Record<Face, Lab> {
  const looks = profileLooks(profile);
  return Object.fromEntries(FACES.map((f) => [f, looks[profile.scheme[f]]])) as Record<Face, Lab>;
}

/**
 * Names each scanned face's color with one of the profile's colors, each used once,
 * closest overall. Also says how far off the colors were on average.
 */
export function nameWithProfile(
  faceColors: Readonly<Record<Face, Lab>>,
  profile: CubeProfile = DEFAULT_PROFILE,
): { names: Record<Face, StickerColor>; distance: number } {
  const looks = profileLooks(profile);
  const table = FACES.map((f) => STICKER_COLORS.map((c) => colorDistance(faceColors[f], looks[c])));
  const pairing = assign(table);
  const names = {} as Record<Face, StickerColor>;
  let total = 0;
  FACES.forEach((f, i) => {
    names[f] = STICKER_COLORS[pairing[i]!]!;
    total += table[i]![pairing[i]!]!;
  });
  return { names, distance: total / FACES.length };
}

/**
 * The real cube, in a profile's colors, if the scan fits that profile: its colors name
 * well and its centers sit the way the profile's do. Null if not.
 */
export function cubeForProfile(
  scanned: CubeState,
  faceColors: Readonly<Record<Face, Lab>>,
  profile: CubeProfile,
): CubeState | null {
  const { names } = nameWithProfile(faceColors, profile);
  return realCube(scanned, names, profile.scheme);
}

/**
 * The profile that fits a scan best (its colors closest, with centers in its layout), or
 * null if none does (a new cube). `profiles` should include the standard one.
 *
 * The scan's colors must also get the profile's color words: a cube with pink where
 * orange goes is a new cube, even though pink is the closest of the usual six. Every
 * cube with the usual colors fits the usual profile.
 */
export function bestProfile(
  scanned: CubeState,
  faceColors: Readonly<Record<Face, Lab>>,
  profiles: readonly CubeProfile[],
): { profile: CubeProfile; cube: CubeState } | null {
  let best: { profile: CubeProfile; cube: CubeState; distance: number } | null = null;
  for (const profile of profiles) {
    const cube = cubeForProfile(scanned, faceColors, profile);
    if (!cube) continue;
    const { names, distance } = nameWithProfile(faceColors, profile);
    if (!sameWords(faceColors, names, profile)) continue;
    if (!best || distance < best.distance) best = { profile, cube, distance };
  }
  return best && { profile: best.profile, cube: best.cube };
}

/** True if the scan's colors, named with a profile's colors, get that profile's words. */
function sameWords(
  faceColors: Readonly<Record<Face, Lab>>,
  names: Readonly<Record<Face, StickerColor>>,
  profile: CubeProfile,
): boolean {
  const colors = {} as Record<StickerColor, Lab>;
  for (const f of FACES) colors[names[f]] = faceColors[f];
  const words = colorWords(colors);
  return STICKER_COLORS.every((c) => words[c] === colorWord(profile, c));
}

/** Brightens colors together so the lightest is as light as a white sticker on screen. */
function forScreen(colors: readonly Lab[]): Lab[] {
  const top = Math.max(...colors.map((c) => c[0]));
  const gain = top > 0 ? Math.min(2.5, 0.95 / top) : 1;
  return colors.map((c) => [c[0] * gain, c[1] * gain, c[2] * gain] as Lab);
}

/** A usual color keeps its own word unless another word is clearly closer. */
const OWN_WORD_BONUS = 0.06;

/**
 * The word for each color: the closest word, each used once. The usual six keep their
 * usual words on a cube with the usual colors; a pink cube says "pink".
 */
export function colorWords(
  colors: Readonly<Record<StickerColor, Lab>>,
): Record<StickerColor, ColorWord> {
  const shown = forScreen(STICKER_COLORS.map((c) => colors[c]));
  const looks = COLOR_WORDS.map((w) => hexToOklab(COLOR_WORD_LOOKS[w]));
  const table = STICKER_COLORS.map((slot, i) =>
    COLOR_WORDS.map(
      (w, j) => colorDistance(shown[i]!, looks[j]!) - (w === slot ? OWN_WORD_BONUS : 0),
    ),
  );
  // Square up the table with empty rows (the words nobody gets).
  const empty = COLOR_WORDS.map(() => 0);
  const square = [...table, ...COLOR_WORDS.slice(STICKER_COLORS.length).map(() => empty)];
  const pairing = assign(square);
  return Object.fromEntries(
    STICKER_COLORS.map((slot, i) => [slot, COLOR_WORDS[pairing[i]!]!]),
  ) as Record<StickerColor, ColorWord>;
}

/**
 * A new profile from a scan: its colors as measured, its layout from its centers, and
 * words for its colors. Each face's color is put in the closest usual color's place, so
 * a cube with the usual colors gets the usual layout and words.
 */
export function profileFromScan(
  faceColors: Readonly<Record<Face, Lab>>,
  id: string,
  name: string,
): CubeProfile {
  const { names } = nameWithProfile(faceColors, DEFAULT_PROFILE);
  const measured = {} as Record<StickerColor, MeasuredColor>;
  for (const f of FACES) measured[names[f]] = faceColors[f];
  const shown = forScreen(STICKER_COLORS.map((c) => [...measured[c]] as Lab));
  const displayColors = Object.fromEntries(
    STICKER_COLORS.map((c, i) => [c, oklabToHex(shown[i]!)]),
  ) as Record<StickerColor, string>;
  const words = colorWords(measured as Record<StickerColor, Lab>);
  const usual = STICKER_COLORS.every((c) => words[c] === c);
  return {
    id,
    name,
    scheme: names,
    displayColors,
    stickerless: false,
    measured,
    ...(usual ? {} : { words }),
  };
}

/** How much a new scan moves a profile's colors (a slow average, so one odd scan can't spoil it). */
const BLEND = 0.25;

/** A profile with its colors nudged toward a new scan of the same cube. */
export function blendScan(
  profile: CubeProfile,
  faceColors: Readonly<Record<Face, Lab>>,
): CubeProfile {
  const { names } = nameWithProfile(faceColors, profile);
  const looks = profileLooks(profile);
  const measured = {} as Record<StickerColor, MeasuredColor>;
  for (const f of FACES) {
    const old = looks[names[f]];
    const now = faceColors[f];
    measured[names[f]] = [0, 1, 2].map((k) => old[k]! * (1 - BLEND) + now[k]! * BLEND) as Lab;
  }
  return { ...profile, measured };
}
