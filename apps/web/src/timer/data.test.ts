import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  addSession,
  addSolve,
  db,
  deleteSession,
  deleteSolve,
  ensureSession,
  exportAll,
  importData,
  listSessions,
  moveSolve,
  restoreSolve,
  sessionSolves,
  setPenalty,
} from "./data";
import { cleanTimerSettings, TIMER_DEFAULTS } from "./settings";

const result = (timeMs: number) => ({
  timeMs,
  penalty: "ok" as const,
  splits: [],
  inspectionMs: null,
});

async function solveIn(session: string, timeMs: number) {
  return addSolve({
    session,
    result: result(timeMs),
    scramble: "R U",
    scrambleKind: "random",
    method: "cfop",
  });
}

beforeEach(async () => {
  await db.sessions.clear();
  await db.solves.clear();
});

describe("timer data", () => {
  it("makes a first session, numbers names, and keeps solves in order", async () => {
    const first = await ensureSession(null);
    expect(await ensureSession(first)).toBe(first);
    expect(await ensureSession("gone")).toBe(first);
    const second = await addSession("practice");
    expect(second.number).toBe(2);
    await solveIn(first, 10_000);
    const b = await solveIn(first, 12_000);
    const solves = await sessionSolves(first);
    expect(solves.map((s) => s.time_ms)).toEqual([10_000, 12_000]);
    expect(b.player_solve_number).toBe(2);
    expect(b.event).toBe("333");
  });

  it("edits penalties, moves solves, deletes and restores", async () => {
    const a = await ensureSession(null);
    const b = (await addSession("evening")).id;
    const s = await solveIn(a, 10_000);
    await setPenalty(s.id, "plus2");
    expect((await sessionSolves(a))[0]!.penalty).toBe("plus2");
    await moveSolve(s.id, b);
    expect(await sessionSolves(a)).toHaveLength(0);
    expect(await sessionSolves(b)).toHaveLength(1);
    await deleteSolve(s.id);
    expect(await sessionSolves(b)).toHaveLength(0);
    await restoreSolve(s.id);
    expect(await sessionSolves(b)).toHaveLength(1);
    await deleteSession(b);
    expect((await listSessions()).map((x) => x.id)).toEqual([a]);
    expect(await sessionSolves(b)).toHaveLength(0);
  });

  it("exports, and imports its own file without doubling solves", async () => {
    const a = await ensureSession(null);
    await solveIn(a, 10_000);
    await solveIn(a, 11_000);
    const file = JSON.parse(JSON.stringify(await exportAll())) as unknown;
    // Same solves again: all skipped.
    expect(await importData(file)).toEqual({ sessions: 0, solves: 0, skipped: 2 });
    // On a fresh device: all come in.
    await db.sessions.clear();
    await db.solves.clear();
    expect(await importData(file)).toEqual({ sessions: 1, solves: 2, skipped: 0 });
    const [session] = await listSessions();
    expect(session!.name).toBe("practice");
    expect((await sessionSolves(session!.id)).map((s) => s.time_ms)).toEqual([10_000, 11_000]);
  });

  it("imports a csTimer file into a new session", async () => {
    const summary = await importData({
      session1: [
        [[0, 9000], "R U", "a comment", 1_700_000_000],
        [[-1, 9500], "F", "", 1_700_000_100],
      ],
      properties: { sessionData: '{"1":{"name":"x","opt":{}}}' },
    });
    expect(summary).toEqual({ sessions: 1, solves: 2, skipped: 0 });
    const [session] = await listSessions();
    expect(session!.name).toBe("imported");
    const solves = await sessionSolves(session!.id);
    expect(solves.map((s) => s.penalty)).toEqual(["ok", "dnf"]);
    expect(JSON.stringify(solves)).not.toContain("comment");
  });

  it("doesn't double a csTimer file imported twice, and keeps twins inside one file", async () => {
    const file = {
      session1: [
        [[0, 9000], "R U", "", 1_700_000_000],
        [[0, 9000], "R U", "", 1_700_000_000],
        [[0, 9500], "F", "", 1_700_000_100],
      ],
    };
    expect(await importData(file)).toEqual({ sessions: 1, solves: 3, skipped: 0 });
    expect(await importData(file)).toEqual({ sessions: 0, solves: 0, skipped: 3 });
    expect(await db.solves.count()).toBe(3);
  });

  it("brings in a solve once, even if the file lists it twice", async () => {
    const a = await ensureSession(null);
    await solveIn(a, 10_000);
    const file = JSON.parse(JSON.stringify(await exportAll())) as { solves: unknown[] };
    file.solves.push(file.solves[0]);
    await db.sessions.clear();
    await db.solves.clear();
    expect(await importData(file)).toEqual({ sessions: 1, solves: 1, skipped: 1 });
  });

  it("saves nothing if an import fails part of the way", async () => {
    const a = await ensureSession(null);
    const b = (await addSession("evening")).id;
    await solveIn(a, 10_000);
    await solveIn(b, 11_000);
    const file = JSON.parse(JSON.stringify(await exportAll())) as unknown;
    await db.sessions.clear();
    await db.solves.clear();
    let calls = 0;
    const fail = () => {
      if (++calls === 2) throw new Error("disk full");
    };
    db.solves.hook("creating", fail);
    try {
      await expect(importData(file)).rejects.toThrow();
    } finally {
      db.solves.hook("creating").unsubscribe(fail);
    }
    expect(await db.solves.count()).toBe(0);
    expect(await db.sessions.count()).toBe(0);
  });

  it("refuses other files", async () => {
    await expect(importData({ hello: "there" })).rejects.toThrow();
  });
});

describe("timer settings", () => {
  it("replaces anything unknown with the default", () => {
    expect(cleanTimerSettings(null)).toEqual(TIMER_DEFAULTS);
    expect(cleanTimerSettings({ holdMs: 7, phases: 4, method: "roux", focus: false })).toEqual({
      ...TIMER_DEFAULTS,
      phases: 4,
      method: "roux",
      focus: false,
    });
  });
});
