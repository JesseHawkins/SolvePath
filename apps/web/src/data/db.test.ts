/** Opening a database saved by an older version of the app: nothing is lost. */
import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterAll, expect, it } from "vitest";
import { db } from "./db";

afterAll(() => db.close());

it("opens a version 1 database, keeps every session and solve, and adds the learning tables", async () => {
  // The first shape of the database, as M6 made it (before the learning tables).
  const old = new Dexie("solvepath");
  old.version(1).stores({
    sessions: "id, order",
    solves: "id, session, created_at, player_solve_number",
  });
  const session = {
    id: "s1",
    name: "practice",
    number: 1,
    order: 0,
    created_at: 1,
    updated_at: 1,
    deleted_at: null,
  };
  const solve = {
    id: "a1",
    session: "s1",
    event: "333",
    player_solve_number: 1,
    time_ms: 12340,
    penalty: "none",
    scramble: "R U R' U'",
    scramble_id: null,
    scramble_kind: "random",
    method: "cfop",
    guided: false,
    phase_splits: [],
    inspection_ms: null,
    source: "timer",
    created_at: 2,
    updated_at: 2,
    deleted_at: null,
  };
  await old.table("sessions").add(session);
  await old.table("solves").add(solve);
  old.close();

  await db.open();
  expect(db.verno).toBe(2);
  expect(await db.sessions.toArray()).toEqual([session]);
  expect(await db.solves.toArray()).toEqual([solve]);
  await db.learning_progress.put({ lesson_id: "beginner.cross", status: "done", updated_at: 3 });
  expect(await db.learning_progress.count()).toBe(1);
});
