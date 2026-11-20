/**
 * A simple clock for trainers and drills: tap it (or press the space bar) to start, and
 * again to stop. Not the full timer: no inspection or holding to start.
 */
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

export type Clock =
  { kind: "ready" } | { kind: "running"; since: number } | { kind: "stopped"; ms: number };

export const seconds = (ms: number) => (ms / 1000).toFixed(2);

export function useTapClock() {
  const [clock, setClock] = useState<Clock>({ kind: "ready" });
  const [shown, setShown] = useState(0);

  // The clock's numbers, while it runs.
  useEffect(() => {
    if (clock.kind !== "running") return;
    let frame = requestAnimationFrame(function tick() {
      setShown(performance.now() - clock.since);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [clock]);

  const press = () => {
    if (clock.kind === "ready") setClock({ kind: "running", since: performance.now() });
    else if (clock.kind === "running") {
      const ms = Math.round(performance.now() - clock.since);
      setShown(ms);
      setClock({ kind: "stopped", ms });
    }
  };
  const pressRef = useRef(press);
  useEffect(() => {
    pressRef.current = press;
  });
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("button, a, input, select, textarea, [role=radio]")) return;
      e.preventDefault();
      pressRef.current();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  return {
    clock,
    shown: clock.kind === "stopped" ? clock.ms : shown,
    press,
    reset: () => {
      setClock({ kind: "ready" });
      setShown(0);
    },
  };
}

export function TapClockButton({
  tap,
  small = false,
  testId,
}: {
  tap: ReturnType<typeof useTapClock>;
  small?: boolean;
  testId?: string;
}) {
  const { t } = useTranslation();
  const { clock } = tap;
  return (
    <button
      type="button"
      onClick={tap.press}
      disabled={clock.kind === "stopped"}
      aria-label={t("learn.trainers.clock")}
      className={`rounded-2xl bg-raised font-mono font-bold tabular-nums disabled:opacity-100 ${
        small ? "min-h-20 text-4xl" : "min-h-32 text-6xl"
      }`}
      data-testid={testId}
    >
      {seconds(tap.shown)}
      <span className="block font-sans text-base font-medium text-muted">
        {clock.kind === "ready"
          ? t("learn.trainers.tapToStart")
          : clock.kind === "running"
            ? t("learn.trainers.tapToStop")
            : ""}
      </span>
    </button>
  );
}
