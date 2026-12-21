/**
 * Runs the timer (`@solvepath/timer`'s state machine) from the keyboard, touch, and the
 * clock. Space (or a long touch on the timer) holds and starts; any key or a tap stops.
 */
import {
  calloutsBetween,
  IDLE,
  step,
  type TimerEvent,
  type TimerOptions,
  type TimerResult,
  type TimerState,
} from "@solvepath/timer";
import { useCallback, useEffect, useRef, useState } from "react";
import { beep, wakeAudio } from "./beep";

/** Older than this, a time stamp isn't a slow page: it's from another clock. */
const OLDEST_EVENT_MS = 5000;

/**
 * When a key or touch really happened, on the timer's clock (`performance.now()`), so a
 * slow page adds no time. A stamp from the future or long ago is on another clock, and
 * then the time is now.
 */
export function eventTime(stamp: number, now = performance.now()): number {
  return stamp <= now && now - stamp < OLDEST_EVENT_MS ? stamp : now;
}

/** True if a key press there belongs to the thing typed in, not the timer. */
function typingInto(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest("[role=dialog]")) return true;
  return target.matches("input, select, textarea, [contenteditable=true]");
}

/** True while the time on the clock changes by itself. */
export function needsClock(state: TimerState): boolean {
  return (
    state.kind === "holding" ||
    state.kind === "inspecting" ||
    state.kind === "running" ||
    (state.kind === "armed" && state.inspectStart !== null)
  );
}

export interface TimerControls {
  state: TimerState;
  /** The last callout reached in this inspection (8000 or 12000), or null. */
  callout: number | null;
  /** `at` is when it really happened (see `eventTime`). */
  press: (at: number) => void;
  release: (at: number) => void;
  cancel: () => void;
}

export function useTimer({
  options,
  sounds,
  enabled,
  onDone,
}: {
  options: TimerOptions;
  sounds: boolean;
  /** Off while a dialog is open. */
  enabled: boolean;
  onDone: (result: TimerResult) => void;
}): TimerControls {
  const [state, setState] = useState<TimerState>(IDLE);
  const [callout, setCallout] = useState<number | null>(null);
  const current = useRef<TimerState>(IDLE);
  const settings = useRef({ options, sounds, enabled, onDone });
  useEffect(() => {
    settings.current = { options, sounds, enabled, onDone };
  });

  const dispatch = useCallback((event: TimerEvent) => {
    const before = current.current;
    const after = step(before, event, settings.current.options);
    if (after === before) return;
    current.current = after;
    setState(after);
    if (after.kind === "inspecting" && before.kind === "priming") setCallout(null);
    if (after.kind === "stopped" && before.kind !== "stopped")
      settings.current.onDone(after.result);
  }, []);

  const press = useCallback(
    (at: number) => {
      wakeAudio();
      dispatch({ type: "press", at });
    },
    [dispatch],
  );
  const release = useCallback((at: number) => dispatch({ type: "release", at }), [dispatch]);
  const cancel = useCallback(() => dispatch({ type: "cancel" }), [dispatch]);

  // The clock: ticks the machine (holds, inspection limits) and gives the callouts.
  useEffect(() => {
    if (!needsClock(state)) return;
    let frame = 0;
    let lastInspect: number | null = null;
    const tick = () => {
      const at = performance.now();
      dispatch({ type: "tick", at });
      const s = current.current;
      const inspectStart =
        s.kind === "inspecting" ||
        ((s.kind === "holding" || s.kind === "armed") && s.inspectStart !== null)
          ? s.inspectStart
          : null;
      if (inspectStart !== null) {
        const elapsed = at - inspectStart;
        const passed = calloutsBetween(lastInspect ?? elapsed - 1, elapsed);
        for (const c of passed) {
          setCallout(c);
          if (settings.current.sounds) beep(c === 8000 ? 1 : 2);
        }
        lastInspect = elapsed;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [state, dispatch]);

  // Keys: space holds and starts; any key stops a running solve; Escape gives up.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!settings.current.enabled || typingInto(e.target)) return;
      const running = current.current.kind === "running";
      if (e.key === "Escape" && !running) {
        cancel();
        return;
      }
      if (e.key !== " " && !running) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (e.repeat) return;
      press(eventTime(e.timeStamp));
    };
    const up = (e: KeyboardEvent) => {
      if (!settings.current.enabled || typingInto(e.target)) return;
      const s = current.current;
      if (e.key === " ") e.preventDefault();
      if (e.key === " " || (s.kind === "stopped" && !s.released)) release(eventTime(e.timeStamp));
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [press, release, cancel]);

  return { state, callout, press, release, cancel };
}
