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

/** True if a key press there belongs to the thing typed in, not the timer. */
function typingInto(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest("[role=dialog]")) return true;
  return target.matches("input, select, textarea, [contenteditable=true]");
}

function needsClock(state: TimerState): boolean {
  return (
    state.kind === "holding" ||
    state.kind === "inspecting" ||
    state.kind === "running" ||
    (state.kind === "armed" && state.inspectStart !== null)
  );
}

export interface TimerControls {
  state: TimerState;
  /** The time now (for drawing the running clock and inspection). */
  now: number;
  /** The last callout reached in this inspection (8000 or 12000), or null. */
  callout: number | null;
  press: () => void;
  release: () => void;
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
  const [now, setNow] = useState(0);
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

  const press = useCallback(() => {
    wakeAudio();
    dispatch({ type: "press", at: performance.now() });
  }, [dispatch]);
  const release = useCallback(
    () => dispatch({ type: "release", at: performance.now() }),
    [dispatch],
  );
  const cancel = useCallback(() => dispatch({ type: "cancel" }), [dispatch]);

  // The clock: ticks the machine (holds, inspection limits) and redraws the time.
  useEffect(() => {
    if (!needsClock(state)) return;
    let frame = 0;
    let lastInspect: number | null = null;
    const tick = () => {
      const at = performance.now();
      dispatch({ type: "tick", at });
      setNow(at);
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
      press();
    };
    const up = (e: KeyboardEvent) => {
      if (!settings.current.enabled || typingInto(e.target)) return;
      const s = current.current;
      if (e.key === " ") e.preventDefault();
      if (e.key === " " || (s.kind === "stopped" && !s.released)) release();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [press, release, cancel]);

  return { state, now, callout, press, release, cancel };
}
