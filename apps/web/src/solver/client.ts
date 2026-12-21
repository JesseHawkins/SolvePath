/**
 * Talking to the solver worker. One worker is shared by every page that
 * solves; it starts the first time a page asks for it and builds its
 * tables right away, so the first solve is quick.
 */
import * as Comlink from "comlink";
import { useLearnPrefs } from "../learn/prefs";
import type { SolverApi } from "./worker";

let shared: Comlink.Remote<SolverApi> | null = null;
/** Fails when the shared worker breaks (a broken worker never answers). */
let broken: Promise<never> | null = null;
let stopWatching = () => {};

function startWorker(): { worker: Worker; remote: Comlink.Remote<SolverApi> } {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  return { worker, remote: Comlink.wrap<SolverApi>(worker) };
}

/** The shared solver (already warming up). */
export function solver(): Comlink.Remote<SolverApi> {
  if (!shared) {
    const { worker, remote } = startWorker();
    shared = remote;
    broken = new Promise((_, reject) => {
      worker.addEventListener("error", (e) => {
        worker.terminate();
        stopWatching();
        shared = null; // the next question starts a new one
        reject(new Error(`The solver broke: ${e.message}`));
      });
    });
    broken.catch(() => {}); // told to whoever is asking, in askSolver
    // "My algorithms": the worker uses your picks, now and whenever they change.
    void remote.setPreferred(useLearnPrefs.getState().preferred);
    stopWatching = useLearnPrefs.subscribe((s, before) => {
      if (s.preferred !== before.preferred) void remote.setPreferred(s.preferred);
    });
    void remote.warmUp();
  }
  return shared;
}

/** Asks the shared solver something. Fails if the worker breaks, instead of waiting forever. */
export async function askSolver<T>(
  ask: (solver: Comlink.Remote<SolverApi>) => Promise<T>,
): Promise<T> {
  const answer = ask(solver());
  return Promise.race([answer, broken!]);
}

/** A fresh worker of its own, for the benchmark (so table times are measured from cold). */
export function freshSolver() {
  return startWorker();
}
