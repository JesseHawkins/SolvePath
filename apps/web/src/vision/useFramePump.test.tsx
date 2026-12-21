import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useFramePump } from "./camera";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const video = document.createElement("video");
const pump = (onFrame: () => Promise<void>, onBroken: () => void) =>
  renderHook(({ on }) => useFramePump(video, on, onFrame, onBroken), {
    initialProps: { on: true },
  });
const seconds = (n: number) => act(() => vi.advanceTimersByTimeAsync(n * 1000));

it("goes on after one bad frame", async () => {
  const broken = vi.fn();
  let n = 0;
  const onFrame = vi.fn(() => (++n === 2 ? Promise.reject(new Error("bad")) : Promise.resolve()));
  pump(onFrame, broken);
  await seconds(2);
  expect(onFrame.mock.calls.length).toBeGreaterThan(5);
  expect(broken).not.toHaveBeenCalled();
});

it("says so once when frame after frame fails, and stops", async () => {
  const broken = vi.fn();
  const onFrame = vi.fn(() => Promise.reject(new Error("bad")));
  pump(onFrame, broken);
  await seconds(3);
  expect(broken).toHaveBeenCalledTimes(1);
  expect(onFrame).toHaveBeenCalledTimes(5);
});

it("starts again after a frame that never came back", async () => {
  const onFrame = vi.fn(() => new Promise<void>(() => {}));
  const page = pump(onFrame, () => {});
  await seconds(1);
  expect(onFrame).toHaveBeenCalledTimes(1);
  page.rerender({ on: false });
  page.rerender({ on: true });
  await seconds(1);
  expect(onFrame).toHaveBeenCalledTimes(2);
});
