/**
 * Marking mode's trigger (PLAN.md 5.8): the same two colors mixed up in two scans in a
 * row of the same cube. We remember the last scan's pair on this device (two color
 * names and the cube's id, nothing else).
 */
import { STICKER_COLORS, type StickerColor } from "@solvepath/cube-core";

const KEY = "solvepath.scan.mixedUp";

export interface MixedUp {
  profile: string;
  pair: [StickerColor, StickerColor];
}

const isColor = (c: unknown): c is StickerColor => STICKER_COLORS.includes(c as StickerColor);

export function loadMixedUp(): MixedUp | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<MixedUp> | null;
    if (!v || typeof v.profile !== "string" || !Array.isArray(v.pair)) return null;
    const [a, b] = v.pair;
    return isColor(a) && isColor(b) && a !== b ? { profile: v.profile, pair: [a, b] } : null;
  } catch {
    return null;
  }
}

export function saveMixedUp(entry: MixedUp | null): void {
  if (entry) localStorage.setItem(KEY, JSON.stringify(entry));
  else localStorage.removeItem(KEY);
}

/** True if both are the same cube and the same two colors (either order). */
export function sameMixUp(a: MixedUp | null, b: MixedUp | null): boolean {
  if (!a || !b || a.profile !== b.profile) return false;
  return [...a.pair].sort().join() === [...b.pair].sort().join();
}
