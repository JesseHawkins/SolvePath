/**
 * Reading csTimer's export file (PLAN.md 9). Checked against csTimer's source
 * (github.com/cs0x7f/cstimer, src/js/stats/stats.js, 2026-11-20):
 *
 * - The file is a JSON object with `session1`, `session2`, ... (each a list of
 *   solves) and `properties`, whose `sessionData` (a JSON string, or an object)
 *   maps "1", "2", ... to `{ name, opt: { scrType } }`.
 * - A solve is `[[penalty, phaseN end, ..., phase1 end], scramble, comment, timestamp, ...]`.
 *   Penalty is 0, 2000 (+2), or -1 (DNF). Phase ends are ms from the start, last phase
 *   first; the first number is the whole time. The timestamp is in seconds.
 *
 * We keep 3x3 sessions only (scrType "333", the default), drop comments (no free
 * text), and keep a scramble only if it's plain cube moves. Session names aren't
 * kept either; the app gives imported sessions picked names.
 */
import type { Penalty } from "./machine";

export interface ImportedSolve {
  timeMs: number;
  penalty: Penalty;
  scramble: string;
  /** When it was done (ms since 1970). */
  doneAt: number;
  /** Each phase's time (ms), or empty. */
  splits: number[];
}

export interface ImportedSession {
  /** csTimer's session number, to keep their order. */
  number: number;
  solves: ImportedSolve[];
}

export interface CsTimerImport {
  sessions: ImportedSession[];
  /** Solves left out: other puzzles, or ones we couldn't read. */
  skipped: number;
}

/** Longest time we accept (a day): anything longer is a broken record. */
const MAX_MS = 24 * 60 * 60 * 1000;
/** Plain moves only: face turns, wide turns, slices, rotations. */
const SCRAMBLE = /^(?:[URFDLBMESxyz]w?['2]?\s*)*$/;

/** Keeps a scramble only if it's plain moves (and not too long); otherwise "". */
export function cleanScramble(text: unknown): string {
  if (typeof text !== "string") return "";
  const trimmed = text.trim().replace(/\s+/g, " ");
  return trimmed.length <= 400 && SCRAMBLE.test(trimmed) ? trimmed : "";
}

function readSolve(raw: unknown): ImportedSolve | null {
  if (!Array.isArray(raw) || !Array.isArray(raw[0])) return null;
  const times = raw[0] as unknown[];
  if (!times.every((t) => typeof t === "number" && Number.isFinite(t))) return null;
  const [pen, total, ...ends] = times as number[];
  if (pen === undefined || total === undefined) return null;
  if (total < 0 || total > MAX_MS) return null;
  if (pen !== 0 && pen !== 2000 && pen !== -1) return null;
  const penalty: Penalty = pen === -1 ? "dnf" : pen === 2000 ? "plus2" : "ok";
  const stamp: unknown = raw[3];
  const doneAt = typeof stamp === "number" && Number.isFinite(stamp) ? stamp * 1000 : 0;
  // Phase ends, first phase first, then the whole time; then each phase's own time.
  const allEnds = [...ends].reverse();
  allEnds.push(total);
  const ok = allEnds.every((e, i) => e >= (i === 0 ? 0 : allEnds[i - 1]!));
  const splits =
    ends.length > 0 && ok ? allEnds.map((e, i) => e - (i === 0 ? 0 : allEnds[i - 1]!)) : [];
  return {
    timeMs: Math.round(total),
    penalty,
    scramble: cleanScramble(raw[1]),
    doneAt: Math.round(doneAt),
    splits: splits.map(Math.round),
  };
}

function sessionTypes(properties: unknown): Map<number, string> {
  const types = new Map<number, string>();
  if (typeof properties !== "object" || properties === null) return types;
  let data: unknown = (properties as Record<string, unknown>).sessionData;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return types;
    }
  }
  if (typeof data !== "object" || data === null) return types;
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const opt = (value as { opt?: { scrType?: unknown } } | null)?.opt;
    const type = typeof opt?.scrType === "string" ? opt.scrType : "333";
    types.set(Number(key), type);
  }
  return types;
}

/** True if this looks like a csTimer export. */
export function isCsTimerExport(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    Object.keys(data).some((k) => /^session\d+$/.test(k))
  );
}

/** Reads a csTimer export (already parsed from JSON). */
export function readCsTimer(data: unknown): CsTimerImport {
  if (!isCsTimerExport(data)) return { sessions: [], skipped: 0 };
  const record = data as Record<string, unknown>;
  const types = sessionTypes(record.properties);
  const sessions: ImportedSession[] = [];
  let skipped = 0;
  for (const [key, value] of Object.entries(record)) {
    const match = /^session(\d+)$/.exec(key);
    if (!match) continue;
    let list: unknown = value;
    if (typeof list === "string") {
      try {
        list = JSON.parse(list);
      } catch {
        continue;
      }
    }
    if (!Array.isArray(list)) continue;
    const number = Number(match[1]);
    if ((types.get(number) ?? "333") !== "333") {
      skipped += list.length;
      continue;
    }
    const solves: ImportedSolve[] = [];
    for (const raw of list) {
      const solve = readSolve(raw);
      if (solve) solves.push(solve);
      else skipped++;
    }
    if (solves.length > 0) sessions.push({ number, solves });
  }
  sessions.sort((a, b) => a.number - b.number);
  return { sessions, skipped };
}
