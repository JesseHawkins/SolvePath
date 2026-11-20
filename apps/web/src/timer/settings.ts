/**
 * Timer settings, saved on this device (spec 5.8).
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const HOLD_CHOICES = [0, 300, 500, 1000] as const;
export const PHASE_CHOICES = [1, 2, 4] as const;
export const TIMER_METHODS = ["beginner", "cfop2", "cfop", "roux", "zz", "other"] as const;
export const SCRAMBLE_KINDS = ["random", "easy"] as const;

export type TimerMethod = (typeof TIMER_METHODS)[number];
export type ScrambleKind = (typeof SCRAMBLE_KINDS)[number];

interface TimerSettingsValues {
  /** How long to hold before the timer is ready (ms). */
  holdMs: (typeof HOLD_CHOICES)[number];
  inspection: boolean;
  /** Beeps at 8 and 12 seconds of inspection. */
  sounds: boolean;
  phases: (typeof PHASE_CHOICES)[number];
  /** The way you solve, saved with each solve. */
  method: TimerMethod;
  scrambleKind: ScrambleKind;
  /** Hide everything but the time during a solve. */
  focus: boolean;
  /** The session new solves go into. */
  sessionId: string | null;
}

interface TimerSettings extends TimerSettingsValues {
  set: (values: Partial<TimerSettingsValues>) => void;
}

export const TIMER_DEFAULTS: TimerSettingsValues = {
  holdMs: 300,
  inspection: false,
  sounds: true,
  phases: 1,
  method: "beginner",
  scrambleKind: "random",
  focus: true,
  sessionId: null,
};

const oneOf = <T>(choices: readonly T[], value: unknown, fallback: T): T =>
  choices.includes(value as T) ? (value as T) : fallback;

/** Saved settings, with anything we don't know replaced by the default. */
export function cleanTimerSettings(saved: unknown): TimerSettingsValues {
  const s = (typeof saved === "object" && saved !== null ? saved : {}) as Record<string, unknown>;
  const d = TIMER_DEFAULTS;
  return {
    holdMs: oneOf(HOLD_CHOICES, s.holdMs, d.holdMs),
    inspection: typeof s.inspection === "boolean" ? s.inspection : d.inspection,
    sounds: typeof s.sounds === "boolean" ? s.sounds : d.sounds,
    phases: oneOf(PHASE_CHOICES, s.phases, d.phases),
    method: oneOf(TIMER_METHODS, s.method, d.method),
    scrambleKind: oneOf(SCRAMBLE_KINDS, s.scrambleKind, d.scrambleKind),
    focus: typeof s.focus === "boolean" ? s.focus : d.focus,
    sessionId: typeof s.sessionId === "string" ? s.sessionId : null,
  };
}

export const useTimerSettings = create<TimerSettings>()(
  persist(
    (set) => ({
      ...TIMER_DEFAULTS,
      set: (values) => set(values),
    }),
    {
      name: "solvepath.timer",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => cleanTimerSettings(s),
      merge: (saved, current) => ({ ...current, ...cleanTimerSettings(saved) }),
    },
  ),
);
