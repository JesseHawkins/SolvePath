/**
 * The chart of a session's times (spec 5.8), drawn with uPlot: each solve, and the
 * averages of 5 and 12. DNFs leave a gap.
 */
import { DNF, effectiveMs, formatTime, rolling, type TimedSolve } from "@solvepath/timer";
import { useEffect, useRef } from "react";
import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";
import type { ThemeTokens } from "../theme/tokens";
import { useThemeTokens } from "../theme/useThemeTokens";

const HEIGHT = 220;

const seconds = (ms: number | null) => (ms === null || ms === DNF ? null : ms / 1000);

/** Draws the chart into `box`; returns a function that takes it away again. */
function drawChart(
  box: HTMLDivElement,
  solves: readonly TimedSolve[],
  tokens: ThemeTokens,
  names: { times: string; ao5: string; ao12: string },
): () => void {
  const axis = {
    stroke: tokens.muted,
    grid: { stroke: tokens.border, width: 1 },
    ticks: { stroke: tokens.border, width: 1 },
  };
  const plot = new uPlot(
    {
      width: Math.max(200, box.clientWidth),
      height: HEIGHT,
      scales: { x: { time: false } },
      // Names only (the numbers are on the axes).
      legend: { live: false },
      series: [
        {},
        {
          label: names.times,
          stroke: tokens.accent,
          width: 1.5,
          points: { show: true, size: 6, fill: tokens.accent },
          value: (_u, v) => (v === null ? "-" : formatTime(v * 1000)),
        },
        {
          label: names.ao5,
          stroke: tokens.success,
          width: 2,
          value: (_u, v) => (v === null ? "-" : formatTime(v * 1000)),
        },
        {
          label: names.ao12,
          stroke: tokens.warning,
          width: 2,
          value: (_u, v) => (v === null ? "-" : formatTime(v * 1000)),
        },
      ],
      axes: [
        {
          ...axis,
          values: (_u, ticks) => ticks.map((v) => (Number.isInteger(v) ? String(v) : "")),
        },
        { ...axis, size: 60, values: (_u, ticks) => ticks.map((v) => formatTime(v * 1000)) },
      ],
    },
    [
      solves.map((_, i) => i + 1),
      solves.map((s) => seconds(effectiveMs(s))),
      rolling("ao5", solves).map(seconds),
      rolling("ao12", solves).map(seconds),
    ],
    box,
  );
  const resize = new ResizeObserver(() =>
    plot.setSize({ width: Math.max(200, box.clientWidth), height: HEIGHT }),
  );
  resize.observe(box);
  return () => {
    resize.disconnect();
    plot.destroy();
  };
}

export function TimeChart({
  solves,
  label,
  names,
}: {
  solves: readonly TimedSolve[];
  label: string;
  names: { times: string; ao5: string; ao12: string };
}) {
  const box = useRef<HTMLDivElement>(null);
  const tokens = useThemeTokens();
  const { times, ao5, ao12 } = names;
  useEffect(() => {
    if (!box.current) return;
    return drawChart(box.current, solves, tokens, { times, ao5, ao12 });
  }, [solves, tokens, times, ao5, ao12]);
  return (
    <div ref={box} role="img" aria-label={label} className="w-full" data-testid="timer-chart" />
  );
}
