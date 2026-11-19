/**
 * Marks: colored outlines on pieces, so you can watch where they go.
 *
 * A mark belongs to a sticker's own number (where it sits on a solved cube),
 * not to a place on the cube, so it moves with the piece through every turn.
 * Your own marks are saved on this device. The Solve page also marks the
 * pieces each step works on (not saved).
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { STICKERS, type CubeState } from "@solvepath/cube-core";
import { CUBE_DRAWING } from "../theme/tokens";

export const MARK_COLORS = ["pink", "teal", "violet", "black"] as const;
export type MarkColor = (typeof MARK_COLORS)[number];
export const MARK_PATTERNS = ["ring", "stripes", "dot"] as const;
export type MarkPattern = (typeof MARK_PATTERNS)[number];
/** What a tap marks: the whole piece, one sticker, or the nine stickers on that side now. */
export const MARK_TARGETS = ["piece", "sticker", "side"] as const;
export type MarkTarget = (typeof MARK_TARGETS)[number];

export interface Mark {
  color: MarkColor;
  pattern: MarkPattern;
}
/** Sticker number (its place on a solved cube) to its mark. */
export type Marks = Readonly<Record<number, Mark>>;

export const markColorHex = (c: MarkColor): string => CUBE_DRAWING.marks[c];

/** The places a tap on place `at` marks, for this kind of mark. */
export function placesFor(target: MarkTarget, at: number): number[] {
  const sticker = STICKERS[at]!;
  if (target === "sticker") return [at];
  if (target === "side") {
    const face = Math.floor(at / 9);
    return Array.from({ length: 9 }, (_, i) => face * 9 + i);
  }
  return STICKERS.filter((s) => s.cubie.every((v, i) => v === sticker.cubie[i])).map(
    (s) => s.index,
  );
}

/** Which places on the cube show a mark right now. */
export function markedPlaces(state: CubeState, marks: Marks): number[] {
  return Array.from(state).flatMap((id, place) => (marks[id] ? [place] : []));
}

/** Sets this mark on these stickers, or takes it off if they all have it already. */
export function toggleMarks(marks: Marks, ids: readonly number[], mark: Mark): Marks {
  const all = ids.every((id) => {
    const m = marks[id];
    return m?.color === mark.color && m.pattern === mark.pattern;
  });
  const next: Record<number, Mark> = { ...marks };
  for (const id of ids) {
    if (all) delete next[id];
    else next[id] = mark;
  }
  return next;
}

interface MarkStore {
  marks: Marks;
  color: MarkColor;
  pattern: MarkPattern;
  target: MarkTarget;
  /** Mark mode: a tap on the cube marks a piece instead of a swipe turning a layer. Not saved. */
  marking: boolean;
  setMarking: (on: boolean) => void;
  setColor: (c: MarkColor) => void;
  setPattern: (p: MarkPattern) => void;
  setTarget: (t: MarkTarget) => void;
  /** Marks (or unmarks) what's at place `at` on a cube in `state`. */
  tap: (state: CubeState, at: number) => void;
  clear: () => void;
}

const isMark = (m: unknown): m is Mark =>
  typeof m === "object" &&
  m !== null &&
  MARK_COLORS.includes((m as Mark).color) &&
  MARK_PATTERNS.includes((m as Mark).pattern);

export const useMarks = create<MarkStore>()(
  persist(
    (set, get) => ({
      marks: {},
      color: "pink",
      pattern: "ring",
      target: "piece",
      marking: false,
      setMarking: (marking) => set({ marking }),
      setColor: (color) => set({ color }),
      setPattern: (pattern) => set({ pattern }),
      setTarget: (target) => set({ target }),
      tap: (state, at) => {
        const { marks, color, pattern, target } = get();
        const ids = placesFor(target, at).map((p) => state[p]!);
        set({ marks: toggleMarks(marks, ids, { color, pattern }) });
      },
      clear: () => set({ marks: {} }),
    }),
    {
      name: "solvepath.marks",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ marks: s.marks, color: s.color, pattern: s.pattern, target: s.target }),
      // Keep only what we understand.
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<MarkStore>;
        const marks: Record<number, Mark> = {};
        for (const [id, m] of Object.entries(s.marks ?? {})) {
          const n = Number(id);
          if (Number.isInteger(n) && n >= 0 && n < 54 && isMark(m)) marks[n] = m;
        }
        return {
          ...current,
          marks,
          color: MARK_COLORS.includes(s.color as MarkColor) ? s.color! : current.color,
          pattern: MARK_PATTERNS.includes(s.pattern as MarkPattern) ? s.pattern! : current.pattern,
          target: MARK_TARGETS.includes(s.target as MarkTarget) ? s.target! : current.target,
        };
      },
    },
  ),
);
