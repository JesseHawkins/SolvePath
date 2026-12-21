import { afterEach, beforeEach, expect, it, vi } from "vitest";

let workers: FakeWorker[] = [];
/** A worker that never answers (as a broken one). */
class FakeWorker extends EventTarget {
  constructor() {
    super();
    workers.push(this);
  }
  postMessage() {}
  terminate() {}
}

beforeEach(() => {
  workers = [];
  vi.resetModules();
  vi.stubGlobal("Worker", FakeWorker);
});
afterEach(() => void vi.unstubAllGlobals());

it("fails when the solver breaks, and starts a new one for the next question", async () => {
  const { askSolver, solver } = await import("./client");
  const answer = askSolver((s) => s.drill("cross"));
  expect(workers).toHaveLength(1);
  workers[0]!.dispatchEvent(new Event("error"));
  await expect(answer).rejects.toThrow("The solver broke");
  solver();
  expect(workers).toHaveLength(2);
});
