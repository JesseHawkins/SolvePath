/**
 * The big time. It ticks on its own, about 60 times a second, so the rest of the
 * page (the averages above all) is not worked out again for every tick.
 */
import { formatSolve, formatTime, INSPECTION_MS, type TimerState } from "@solvepath/timer";
import { useEffect, useState } from "react";
import type { SolveRecord } from "./data";
import { needsClock } from "./useTimer";

type Tone = "plain" | "holding" | "armed" | "inspect" | "late";
const TONE: Record<Tone, string> = {
  plain: "text-text",
  holding: "text-danger",
  armed: "text-success",
  inspect: "text-warning",
  late: "text-danger",
};

/** What the big clock shows, and in which color. */
function clockFace(state: TimerState, now: number, last: SolveRecord | null): [string, Tone] {
  const inspectStart =
    state.kind === "inspecting" ||
    ((state.kind === "holding" || state.kind === "armed") && state.inspectStart !== null)
      ? state.inspectStart
      : null;
  const tone: Tone =
    state.kind === "holding" ? "holding" : state.kind === "armed" ? "armed" : "inspect";
  if (inspectStart !== null) {
    const elapsed = Math.max(0, now - inspectStart);
    const left = Math.ceil((INSPECTION_MS - elapsed) / 1000);
    if (left > 0) return [String(left), state.kind === "inspecting" && left <= 3 ? "late" : tone];
    return ["+2", state.kind === "inspecting" ? "late" : tone];
  }
  switch (state.kind) {
    case "priming":
      return ["15", "inspect"];
    case "holding":
    case "armed":
      return ["0.00", tone];
    case "running":
      return [formatTime(Math.max(0, now - state.start)), "plain"];
    case "stopped":
      return [formatSolve(state.result.timeMs, state.result.penalty), "plain"];
    default:
      return [last ? formatSolve(last.time_ms, last.penalty) : "0.00", "plain"];
  }
}

/** The time now, updated on every frame while `ticking`. */
function useNow(ticking: boolean): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!ticking) return;
    let frame = 0;
    const tick = () => {
      setNow(performance.now());
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [ticking]);
  return now;
}

export function ClockFace({ state, last }: { state: TimerState; last: SolveRecord | null }) {
  const now = useNow(needsClock(state));
  const [face, tone] = clockFace(state, now, last);
  return (
    <p
      className={`text-center text-7xl font-bold tabular-nums sm:text-8xl ${TONE[tone]}`}
      data-testid="timer-time"
      data-state={state.kind}
    >
      {face}
    </p>
  );
}
