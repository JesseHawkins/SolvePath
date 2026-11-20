/** The vision worker (scan reading runs off the main thread), one per page that scans. */
import * as Comlink from "comlink";
import { useEffect, useMemo } from "react";
import type { VisionApi } from "./worker";

export function useVisionWorker() {
  const api = useMemo(() => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    return { worker, remote: Comlink.wrap<VisionApi>(worker) };
  }, []);
  useEffect(() => () => api.worker.terminate(), [api]);
  return api.remote;
}
