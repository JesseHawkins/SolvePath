/**
 * The timer as a state machine (PLAN.md 9). Pure: every event carries its own time
 * (from `performance.now()` in the app), so tests can drive it with made-up times.
 *
 * Without inspection: press and hold (red), held long enough (green, "armed"),
 * let go to start, press anything to stop.
 * With inspection: press and let go to start 15 seconds of looking, then the same
 * hold, let go, solve. Starting after 15 s adds 2 seconds; after 17 s it's a DNF.
 * With phases, each press while running marks the end of a phase; the last stops.
 */

export type Penalty = "ok" | "plus2" | "dnf";

export interface TimerOptions {
  /** How long to hold before the timer is ready to start (ms). */
  holdMs: number;
  /** WCA-style 15 s inspection before each solve. */
  inspection: boolean;
  /** How many parts to time (1 means no splits). */
  phases: number;
}

export interface TimerResult {
  /** The solve's time, without any penalty added (ms). */
  timeMs: number;
  penalty: Penalty;
  /** How long each phase took (ms); empty without phases. Adds up to timeMs. */
  splits: number[];
  /** How long inspection took (ms), or null without inspection. */
  inspectionMs: number | null;
}

export type TimerState =
  | { kind: "idle" }
  /** Pressed, to start inspection when let go. */
  | { kind: "priming" }
  | { kind: "inspecting"; inspectStart: number }
  /** Pressed, not held long enough yet. `inspectStart` is set during inspection. */
  | { kind: "holding"; since: number; inspectStart: number | null }
  /** Held long enough: let go to start. */
  | { kind: "armed"; inspectStart: number | null }
  | {
      kind: "running";
      start: number;
      /** When each phase so far ended (ms since start). */
      marks: number[];
      inspectionMs: number | null;
      penalty: Penalty;
    }
  /** Stopped. `released` is false until the key or finger that stopped it is lifted. */
  | { kind: "stopped"; result: TimerResult; released: boolean };

export type TimerEvent =
  | { type: "press"; at: number }
  | { type: "release"; at: number }
  | { type: "tick"; at: number }
  /** Escape: give up on inspection or a hold (not a running solve). */
  | { type: "cancel" };

export const INSPECTION_MS = 15_000;
export const INSPECTION_DNF_MS = 17_000;
/** When the inspection callouts happen (ms into inspection). */
export const CALLOUTS_MS = [8_000, 12_000] as const;

export const IDLE: TimerState = { kind: "idle" };

/** The penalty for starting `inspectionMs` into inspection (WCA 10f, A3d1). */
export function inspectionPenalty(inspectionMs: number): Penalty {
  if (inspectionMs > INSPECTION_DNF_MS) return "dnf";
  if (inspectionMs > INSPECTION_MS) return "plus2";
  return "ok";
}

/** True while a solve is under way (inspecting through stopping): focus mode shows only the time. */
export function isBusy(state: TimerState): boolean {
  if (state.kind === "inspecting" || state.kind === "running") return true;
  if (state.kind === "holding" || state.kind === "armed") return state.inspectStart !== null;
  return false;
}

/** The inspection clock's start, if inspection is going on. */
function inspectionStart(state: TimerState): number | null {
  if (state.kind === "inspecting") return state.inspectStart;
  if (state.kind === "holding" || state.kind === "armed") return state.inspectStart;
  return null;
}

function stop(state: Extract<TimerState, { kind: "running" }>, at: number): TimerState {
  const timeMs = Math.max(0, Math.round(at - state.start));
  const ends = [...state.marks, timeMs];
  const splits = ends.length > 1 ? ends.map((end, i) => end - (i === 0 ? 0 : ends[i - 1]!)) : [];
  return {
    kind: "stopped",
    released: false,
    result: { timeMs, penalty: state.penalty, splits, inspectionMs: state.inspectionMs },
  };
}

/** Too long in inspection: a DNF without starting. */
function inspectionDnf(inspectStart: number, at: number): TimerState {
  return {
    kind: "stopped",
    released: true,
    result: {
      timeMs: 0,
      penalty: "dnf",
      splits: [],
      inspectionMs: Math.round(at - inspectStart),
    },
  };
}

export function step(state: TimerState, event: TimerEvent, options: TimerOptions): TimerState {
  if (event.type === "cancel") {
    return state.kind === "running" ? state : IDLE;
  }
  const { at } = event;

  // Running too long in inspection is a DNF, whatever happens next.
  const inspectStart = inspectionStart(state);
  if (inspectStart !== null && at - inspectStart > INSPECTION_DNF_MS) {
    return inspectionDnf(inspectStart, at);
  }

  switch (state.kind) {
    case "idle":
    case "stopped": {
      if (state.kind === "stopped" && !state.released) {
        return event.type === "release" ? { ...state, released: true } : state;
      }
      if (event.type !== "press") return state;
      if (options.inspection) return { kind: "priming" };
      return options.holdMs <= 0
        ? { kind: "armed", inspectStart: null }
        : { kind: "holding", since: at, inspectStart: null };
    }
    case "priming":
      return event.type === "release" ? { kind: "inspecting", inspectStart: at } : state;
    case "inspecting":
      if (event.type !== "press") return state;
      return options.holdMs <= 0
        ? { kind: "armed", inspectStart: state.inspectStart }
        : { kind: "holding", since: at, inspectStart: state.inspectStart };
    case "holding":
      if (at - state.since >= options.holdMs) {
        // Long enough. On a slow device the release can come before any tick has said so.
        const armed: TimerState = { kind: "armed", inspectStart: state.inspectStart };
        return event.type === "release" ? step(armed, event, options) : armed;
      }
      if (event.type !== "release") return state;
      return state.inspectStart === null
        ? IDLE
        : { kind: "inspecting", inspectStart: state.inspectStart };
    case "armed": {
      if (event.type !== "release") return state;
      const inspectionMs = state.inspectStart === null ? null : Math.round(at - state.inspectStart);
      return {
        kind: "running",
        start: at,
        marks: [],
        inspectionMs,
        penalty: inspectionMs === null ? "ok" : inspectionPenalty(inspectionMs),
      };
    }
    case "running": {
      if (event.type !== "press") return state;
      if (state.marks.length < options.phases - 1) {
        return { ...state, marks: [...state.marks, Math.max(0, Math.round(at - state.start))] };
      }
      return stop(state, at);
    }
  }
}

/** The callouts (8 s, 12 s) passed between two moments of inspection. */
export function calloutsBetween(fromMs: number, toMs: number): number[] {
  return CALLOUTS_MS.filter((c) => fromMs < c && c <= toMs);
}
