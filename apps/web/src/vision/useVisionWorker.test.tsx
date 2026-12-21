import { act, cleanup, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useVisionWorker } from "./useVisionWorker";

let workers: FakeWorker[] = [];
class FakeWorker extends EventTarget {
  running = true;
  constructor() {
    super();
    workers.push(this);
  }
  postMessage() {}
  terminate() {
    this.running = false;
  }
}
const running = () => workers.filter((w) => w.running);

beforeEach(() => {
  workers = [];
  vi.stubGlobal("Worker", FakeWorker);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it.each([false, true])("keeps one worker, and ends it with the page (strict: %s)", (strict) => {
  const page = renderHook(() => useVisionWorker(() => {}), strict ? { wrapper: StrictMode } : {});
  page.result.current();
  expect(running()).toHaveLength(1);
  page.unmount();
  expect(running()).toHaveLength(0);
});

it("says when the worker breaks, and starts a new one for the next scan", () => {
  const broke = vi.fn();
  const { result } = renderHook(() => useVisionWorker(broke));
  act(() => void workers[0]!.dispatchEvent(new Event("error")));
  expect(broke).toHaveBeenCalledTimes(1);
  expect(running()).toHaveLength(0);
  result.current();
  expect(running()).toHaveLength(1);
});
