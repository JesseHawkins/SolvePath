/**
 * Saved sessions and solves, in IndexedDB through Dexie (PLAN.md 4). The shapes are
 * the PLAN's `sessions` and `solves` collections, so they can sync later unchanged.
 * Everything stays on this device for now.
 */
import type { Penalty, TimerResult } from "@solvepath/timer";
import { cleanScramble, isCsTimerExport, readCsTimer } from "@solvepath/timer";
import {
  db,
  SESSION_NAMES,
  type SessionName,
  type SessionRecord,
  type SolveRecord,
} from "../data/db";
import { TIMER_METHODS, type ScrambleKind, type TimerMethod } from "./settings";

export { db, SESSION_NAMES, type SessionName, type SessionRecord, type SolveRecord };

const now = () => Date.now();

/** Oldest first; solves saved in the same millisecond go by their number. */
const byTime = (a: SolveRecord, b: SolveRecord) =>
  a.created_at - b.created_at || a.player_solve_number - b.player_solve_number;
const newId = () => crypto.randomUUID();

/** Sessions not deleted, in their order. */
export async function listSessions(): Promise<SessionRecord[]> {
  const all = await db.sessions.orderBy("order").toArray();
  return all.filter((s) => s.deleted_at === null);
}

/** A session's solves, oldest first (not deleted ones). */
export async function sessionSolves(session: string): Promise<SolveRecord[]> {
  const list = await db.solves.where("session").equals(session).toArray();
  return list.filter((s) => s.deleted_at === null).sort(byTime);
}

export async function addSession(name: SessionName): Promise<SessionRecord> {
  return db.transaction("rw", db.sessions, async () => {
    const all = await db.sessions.toArray();
    const live = all.filter((s) => s.deleted_at === null);
    const number = Math.max(0, ...live.filter((s) => s.name === name).map((s) => s.number)) + 1;
    const order = Math.max(0, ...all.map((s) => s.order)) + 1;
    const at = now();
    const record: SessionRecord = {
      id: newId(),
      name,
      number,
      order,
      created_at: at,
      updated_at: at,
      deleted_at: null,
    };
    await db.sessions.add(record);
    return record;
  });
}

/** The session to use: the one asked for if it's still there, else the first (made if none). */
export async function ensureSession(wanted: string | null): Promise<string> {
  const sessions = await listSessions();
  if (wanted && sessions.some((s) => s.id === wanted)) return wanted;
  if (sessions[0]) return sessions[0].id;
  return (await addSession("practice")).id;
}

/** Deletes a session and its solves. */
export async function deleteSession(id: string): Promise<void> {
  const at = now();
  await db.transaction("rw", db.sessions, db.solves, async () => {
    await db.sessions.update(id, { deleted_at: at, updated_at: at });
    await db.solves
      .where("session")
      .equals(id)
      .modify((s) => {
        if (s.deleted_at === null) {
          s.deleted_at = at;
          s.updated_at = at;
        }
      });
  });
}

async function nextSolveNumber(): Promise<number> {
  const last = await db.solves.orderBy("player_solve_number").last();
  return (last?.player_solve_number ?? 0) + 1;
}

export interface NewSolve {
  session: string;
  result: TimerResult;
  scramble: string;
  scrambleKind: ScrambleKind;
  method: TimerMethod;
}

export async function addSolve({
  session,
  result,
  scramble,
  scrambleKind,
  method,
}: NewSolve): Promise<SolveRecord> {
  return db.transaction("rw", db.solves, async () => {
    const at = now();
    const record: SolveRecord = {
      id: newId(),
      session,
      event: "333",
      player_solve_number: await nextSolveNumber(),
      time_ms: result.timeMs,
      penalty: result.penalty,
      scramble,
      scramble_id: null,
      scramble_kind: scrambleKind,
      method,
      guided: false,
      phase_splits: result.splits,
      inspection_ms: result.inspectionMs,
      source: "timer",
      created_at: at,
      updated_at: at,
      deleted_at: null,
    };
    await db.solves.add(record);
    return record;
  });
}

export async function setPenalty(id: string, penalty: Penalty): Promise<void> {
  await db.solves.update(id, { penalty, updated_at: now() });
}

export async function moveSolve(id: string, session: string): Promise<void> {
  await db.solves.update(id, { session, updated_at: now() });
}

/** Deletes a solve (it can be brought back with `restoreSolve`). */
export async function deleteSolve(id: string): Promise<void> {
  const at = now();
  await db.solves.update(id, { deleted_at: at, updated_at: at });
}

export async function restoreSolve(id: string): Promise<void> {
  await db.solves.update(id, { deleted_at: null, updated_at: now() });
}

// ---- Export and import ----

export const EXPORT_FORMAT = "solvepath-timer";

export interface TimerExport {
  format: typeof EXPORT_FORMAT;
  version: 1;
  exported_at: number;
  sessions: SessionRecord[];
  solves: SolveRecord[];
}

/** Everything saved (not deleted), as one object to save as a JSON file. */
export async function exportAll(): Promise<TimerExport> {
  const sessions = await listSessions();
  const solves = (await db.solves.toArray()).filter((s) => s.deleted_at === null).sort(byTime);
  return { format: EXPORT_FORMAT, version: 1, exported_at: now(), sessions, solves };
}

export interface ImportSummary {
  sessions: number;
  solves: number;
  /** Solves left out: already here, other puzzles, or unreadable. */
  skipped: number;
}

const PENALTIES: readonly Penalty[] = ["ok", "plus2", "dnf"];
const isTime = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 86_400_000;

/** A solve from one of our own export files, checked field by field (or null). */
function cleanSolve(raw: unknown, sessions: Map<string, string>): SolveRecord | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const session = typeof r.session === "string" ? sessions.get(r.session) : undefined;
  if (typeof r.id !== "string" || !session) return null;
  if (r.event !== "333" || !isTime(r.time_ms) || !PENALTIES.includes(r.penalty as Penalty)) {
    return null;
  }
  const created =
    typeof r.created_at === "number" && Number.isFinite(r.created_at) ? r.created_at : 0;
  const splits =
    Array.isArray(r.phase_splits) && r.phase_splits.every(isTime) ? r.phase_splits : [];
  return {
    id: r.id,
    session,
    event: "333",
    // Kept for ordering only (solves done in the same millisecond); renumbered on import.
    player_solve_number:
      typeof r.player_solve_number === "number" && Number.isFinite(r.player_solve_number)
        ? r.player_solve_number
        : 0,
    time_ms: Math.round(r.time_ms),
    penalty: r.penalty as Penalty,
    scramble: cleanScramble(r.scramble),
    scramble_id: null,
    scramble_kind: r.scramble_kind === "easy" ? "easy" : "random",
    method: TIMER_METHODS.includes(r.method as TimerMethod) ? (r.method as TimerMethod) : "other",
    guided: r.guided === true,
    phase_splits: splits.map(Math.round),
    inspection_ms: isTime(r.inspection_ms) ? Math.round(r.inspection_ms) : null,
    source: "import",
    created_at: created,
    updated_at: now(),
    deleted_at: null,
  };
}

/** What makes two csTimer solves the same one: csTimer files have no ids. */
const sameSolve = (s: SolveRecord) => [s.created_at, s.time_ms, s.penalty, s.scramble].join("|");

/**
 * Adds the solves (numbering them after the ones already here), skipping ones we have.
 * All of them are saved, or none if something goes wrong.
 */
async function addImported(
  groups: { name: SessionName; solves: SolveRecord[] }[],
  skippedBefore: number,
  matchBy: (s: SolveRecord) => string,
): Promise<ImportSummary> {
  return db.transaction("rw", db.sessions, db.solves, async () => {
    let skipped = skippedBefore;
    let solves = 0;
    let sessions = 0;
    const here = new Set((await db.solves.toArray()).map(matchBy));
    const ids = new Set<string>();
    for (const group of groups) {
      const fresh: SolveRecord[] = [];
      for (const s of group.solves) {
        if (here.has(matchBy(s)) || ids.has(s.id)) skipped++;
        else fresh.push(s);
        ids.add(s.id);
      }
      if (fresh.length === 0) continue;
      const session = await addSession(group.name);
      sessions++;
      let number = await nextSolveNumber();
      fresh.sort(byTime);
      await db.solves.bulkAdd(
        fresh.map((s) => ({ ...s, session: session.id, player_solve_number: number++ })),
      );
      solves += fresh.length;
    }
    return { sessions, solves, skipped };
  });
}

/** Imports a file: our own export, or csTimer's. Throws if it's neither. */
export async function importData(data: unknown): Promise<ImportSummary> {
  if (
    typeof data === "object" &&
    data !== null &&
    (data as { format?: unknown }).format === EXPORT_FORMAT
  ) {
    const file = data as { sessions?: unknown; solves?: unknown };
    const rawSessions = Array.isArray(file.sessions) ? file.sessions : [];
    const names = new Map<string, SessionName>();
    const ids = new Map<string, string>();
    for (const raw of rawSessions) {
      const s = raw as Partial<SessionRecord> | null;
      if (s && typeof s.id === "string") {
        ids.set(s.id, s.id);
        names.set(s.id, SESSION_NAMES.includes(s.name as SessionName) ? s.name! : "imported");
      }
    }
    const rawSolves = Array.isArray(file.solves) ? file.solves : [];
    const groups = new Map<string, SolveRecord[]>();
    let skipped = 0;
    for (const raw of rawSolves) {
      const solve = cleanSolve(raw, ids);
      if (!solve) {
        skipped++;
        continue;
      }
      groups.set(solve.session, [...(groups.get(solve.session) ?? []), solve]);
    }
    return addImported(
      [...groups].map(([id, solves]) => ({ name: names.get(id) ?? "imported", solves })),
      skipped,
      (s) => s.id,
    );
  }
  if (isCsTimerExport(data)) {
    const read = readCsTimer(data);
    const at = now();
    return addImported(
      read.sessions.map((session) => ({
        name: "imported" as const,
        solves: session.solves.map((s) => ({
          id: newId(),
          session: "",
          event: "333" as const,
          player_solve_number: 0,
          time_ms: s.timeMs,
          penalty: s.penalty,
          scramble: s.scramble,
          scramble_id: null,
          scramble_kind: "random" as const,
          method: "other" as const,
          guided: false,
          phase_splits: s.splits,
          inspection_ms: null,
          source: "import" as const,
          created_at: s.doneAt,
          updated_at: at,
          deleted_at: null,
        })),
      })),
      read.skipped,
      sameSolve,
    );
  }
  throw new Error("not a timer file");
}
