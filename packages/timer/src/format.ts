/**
 * Showing times. A single is shown to the hundredth, cut off (like a stackmat);
 * an average is rounded to the nearest hundredth (WCA 9f1, 9f2).
 */
import { DNF } from "./stats";
import type { Penalty } from "./machine";

function clock(hundredths: number): string {
  const h = Math.floor(hundredths / 360_000);
  const m = Math.floor((hundredths % 360_000) / 6000);
  const s = Math.floor((hundredths % 6000) / 100);
  const cs = String(hundredths % 100).padStart(2, "0");
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${cs}`;
  if (m > 0) return `${m}:${String(s).padStart(2, "0")}.${cs}`;
  return `${s}.${cs}`;
}

/** A time of one solve (ms), cut to hundredths: 12345 → "12.34". */
export function formatTime(ms: number): string {
  if (ms === DNF) return "DNF";
  return clock(Math.floor(Math.max(0, ms) / 10));
}

/** An average or mean (ms), rounded to hundredths. */
export function formatAverage(ms: number | null): string {
  if (ms === null) return "-";
  if (ms === DNF) return "DNF";
  return clock(Math.round(Math.max(0, ms) / 10));
}

/** A solve with its penalty: "12.34", "14.34+", or "DNF(12.34)". */
export function formatSolve(timeMs: number, penalty: Penalty): string {
  if (penalty === "dnf") return timeMs > 0 ? `DNF(${formatTime(timeMs)})` : "DNF";
  if (penalty === "plus2") return `${formatTime(timeMs + 2000)}+`;
  return formatTime(timeMs);
}
