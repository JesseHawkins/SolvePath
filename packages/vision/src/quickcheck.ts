/**
 * Quick check (PLAN.md 5.10): one picture of the side facing the camera (the user's B
 * side), compared with what the plan expects there. Each square is named by the closest
 * of the cube's own colors.
 */
import {
  cameraGridToBackFace,
  STICKER_COLORS,
  type CubeProfile,
  type StickerColor,
} from "@solvepath/cube-core";
import { colorDistance, type Lab } from "./color";
import { profileLooks } from "./profile";

/** At least this many squares must be seen (not under a finger or glare) to say anything. */
export const CHECK_MIN_SEEN = 7;

export interface FaceCheck {
  /** True if it matches, false if not, null if too few squares were seen to tell. */
  match: boolean | null;
  /** What we read, in the B side's order (null where we couldn't see). */
  seen: (StickerColor | null)[];
}

/**
 * `shot` is the picture's 9 squares in camera order; `expected` the B side's 9 colors.
 * With the camera's flip unknown, either way round matching counts.
 */
export function checkBackFace(
  shot: readonly (Lab | null)[],
  expected: readonly StickerColor[],
  profile: CubeProfile,
  mirrored: boolean | "unknown",
): FaceCheck {
  const looks = profileLooks(profile);
  const named = shot.map((c) =>
    c
      ? STICKER_COLORS.reduce((a, b) =>
          colorDistance(c, looks[b]) < colorDistance(c, looks[a]) ? b : a,
        )
      : null,
  );
  const ways = mirrored === "unknown" ? [false, true] : [mirrored];
  const readings = ways.map((m) => cameraGridToBackFace(named, { mirrored: m }));
  const seenCount = named.filter((c) => c !== null).length;
  if (seenCount < CHECK_MIN_SEEN) return { match: null, seen: readings[0]! };
  const fits = (r: (StickerColor | null)[]) => r.every((c, i) => c === null || c === expected[i]);
  const good = readings.find(fits);
  return { match: good !== undefined, seen: good ?? readings[0]! };
}
