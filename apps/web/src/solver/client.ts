/**
 * Talking to the solver worker. One worker is shared by every page that
 * solves; it starts the first time a page asks for it and builds its
 * tables right away, so the first solve is quick.
 */
import * as Comlink from "comlink";
import { useLearnPrefs } from "../learn/prefs";
import type { SolverApi } from "./worker";

let shared: Comlink.Remote<SolverApi> | null = null;

function startWorker(): { worker: Worker; remote: Comlink.Remote<SolverApi> } {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  return { worker, remote: Comlink.wrap<SolverApi>(worker) };
}

/** The shared solver (already warming up). */
export function solver(): Comlink.Remote<SolverApi> {
  if (!shared) {
    const remote = startWorker().remote;
    shared = remote;
    // "My algorithms": the worker uses your picks, now and whenever they change.
    void remote.setPreferred(useLearnPrefs.getState().preferred);
    useLearnPrefs.subscribe((s, before) => {
      if (s.preferred !== before.preferred) void remote.setPreferred(s.preferred);
    });
    void remote.warmUp();
  }
  return shared;
}

/** A fresh worker of its own, for the benchmark (so table times are measured from cold). */
export function freshSolver() {
  return startWorker();
}
