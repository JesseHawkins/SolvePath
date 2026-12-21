/** The vision worker (scan reading runs off the main thread), one per page that scans. */
import * as Comlink from "comlink";
import { useCallback, useEffect, useRef } from "react";
import type { VisionApi } from "./worker";

/**
 * Gives a function that returns the worker. It starts with the page and ends with it.
 * A worker that breaks never answers again, so it's put away, `onBroken` is told, and
 * the next call starts a new one.
 */
export function useVisionWorker(onBroken: () => void): () => Comlink.Remote<VisionApi> {
  const running = useRef<{ worker: Worker; remote: Comlink.Remote<VisionApi> } | null>(null);
  const tell = useRef(onBroken);
  useEffect(() => {
    tell.current = onBroken;
  }, [onBroken]);

  const end = useCallback(() => {
    running.current?.worker.terminate();
    running.current = null;
  }, []);

  const vision = useCallback(() => {
    if (!running.current) {
      const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
      worker.addEventListener("error", () => {
        if (running.current?.worker !== worker) return;
        end();
        tell.current();
      });
      running.current = { worker, remote: Comlink.wrap<VisionApi>(worker) };
    }
    return running.current.remote;
  }, [end]);

  // Start it now, so it's ready by the first picture.
  useEffect(() => {
    vision();
    return end;
  }, [vision, end]);

  return vision;
}
