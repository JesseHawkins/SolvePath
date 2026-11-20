/**
 * Your cubes (cube profiles, M4), saved on this device only.
 *
 * Each saved cube remembers its six colors as the camera saw them, their
 * layout, and words for them. The cube in use colors every 3D cube and the
 * words on the Solve page, and later scans start from its colors. The
 * standard cube is always there and can't be removed.
 *
 * Names are picked from a list, never typed (a family app: no free text).
 */
import {
  COLOR_WORDS,
  DEFAULT_PROFILE,
  FACES,
  STICKER_COLORS,
  type CubeProfile,
  type StickerColor,
} from "@solvepath/cube-core";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** The names a cube can have (shown as "Speed cube", "Big cube", ...). */
export const PROFILE_NAMES = [
  "speed",
  "smart",
  "classic",
  "sticker",
  "big",
  "small",
  "rainbow",
  "spare",
  "travel",
  "practice",
] as const;
export type ProfileName = (typeof PROFILE_NAMES)[number];

/** At most this many saved cubes (plenty for a family, and keeps storage small). */
export const MAX_PROFILES = 12;

interface ProfileStore {
  profiles: CubeProfile[];
  /** The cube in use: "default" (standard) or a saved cube's id. */
  activeId: string;
  setActive: (id: string) => void;
  /** Saves a new cube (or replaces one with the same id) and makes it the one in use. */
  save: (profile: CubeProfile) => void;
  /** Changes a saved cube (keeps the cube in use as it is). */
  update: (profile: CubeProfile) => void;
  rename: (id: string, name: ProfileName) => void;
  remove: (id: string) => void;
}

const isHex = (v: unknown) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const isNumber3 = (v: unknown) =>
  Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === "number" && Number.isFinite(n));

/** Checks a saved cube read back from storage (anything odd is dropped, not trusted). */
export function isProfile(p: unknown): p is CubeProfile {
  if (typeof p !== "object" || p === null) return false;
  const q = p as Partial<CubeProfile>;
  if (typeof q.id !== "string" || q.id === "default" || typeof q.name !== "string") return false;
  if (!(PROFILE_NAMES as readonly string[]).includes(q.name.replace(/ \d+$/, ""))) return false;
  const scheme = q.scheme as Record<string, unknown> | undefined;
  if (!scheme || !FACES.every((f) => STICKER_COLORS.includes(scheme[f] as StickerColor))) {
    return false;
  }
  if (new Set(FACES.map((f) => scheme[f])).size !== 6) return false;
  const display = q.displayColors as Record<string, unknown> | undefined;
  if (!display || !STICKER_COLORS.every((c) => isHex(display[c]))) return false;
  const measured = q.measured as Record<string, unknown> | undefined;
  if (measured && !STICKER_COLORS.every((c) => isNumber3(measured[c]))) return false;
  const words = q.words as Record<string, unknown> | undefined;
  if (
    words &&
    !STICKER_COLORS.every((c) => (COLOR_WORDS as readonly unknown[]).includes(words[c]))
  ) {
    return false;
  }
  if (q.marked !== undefined && q.marked !== null && !STICKER_COLORS.includes(q.marked)) {
    return false;
  }
  return typeof q.stickerless === "boolean";
}

/** A new id for a saved cube. */
export function newProfileId(): string {
  return `cube-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/** A name from the list that no saved cube has yet ("speed", then "speed 2", ...). */
export function freeName(profiles: readonly CubeProfile[], base: ProfileName): string {
  const taken = new Set(profiles.map((p) => p.name));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base} ${n}`)) return `${base} ${n}`;
}

export const useProfiles = create<ProfileStore>()(
  persist(
    (set, get) => ({
      profiles: [],
      activeId: "default",
      setActive: (id) => {
        if (id === "default" || get().profiles.some((p) => p.id === id)) set({ activeId: id });
      },
      save: (profile) => {
        const others = get().profiles.filter((p) => p.id !== profile.id);
        if (others.length >= MAX_PROFILES) return;
        set({ profiles: [...others, profile], activeId: profile.id });
      },
      update: (profile) =>
        set({ profiles: get().profiles.map((p) => (p.id === profile.id ? profile : p)) }),
      rename: (id, name) => {
        const { profiles } = get();
        set({
          profiles: profiles.map((p) =>
            p.id === id
              ? {
                  ...p,
                  name: freeName(
                    profiles.filter((o) => o.id !== id),
                    name,
                  ),
                }
              : p,
          ),
        });
      },
      remove: (id) => {
        const { profiles, activeId } = get();
        set({
          profiles: profiles.filter((p) => p.id !== id),
          activeId: activeId === id ? "default" : activeId,
        });
      },
    }),
    {
      name: "solvepath.profiles",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ profiles: s.profiles, activeId: s.activeId }),
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<ProfileStore>;
        const profiles = Array.isArray(s.profiles)
          ? s.profiles.filter(isProfile).slice(0, MAX_PROFILES)
          : [];
        const activeId =
          typeof s.activeId === "string" && profiles.some((p) => p.id === s.activeId)
            ? s.activeId
            : "default";
        return { ...current, profiles, activeId };
      },
    },
  ),
);

/** The cube in use (the standard one unless a saved cube is picked). */
export function activeProfile(state = useProfiles.getState()): CubeProfile {
  return state.profiles.find((p) => p.id === state.activeId) ?? DEFAULT_PROFILE;
}

/** The cube in use, kept up to date in a component. */
export function useActiveProfile(): CubeProfile {
  return useProfiles(activeProfile);
}

/** Every cube a scan could be: the standard one and all saved ones. */
export function allProfiles(state = useProfiles.getState()): CubeProfile[] {
  return [DEFAULT_PROFILE, ...state.profiles];
}
