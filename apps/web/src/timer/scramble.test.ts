import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useScramble } from "./scramble";
import type { ScrambleKind } from "./settings";

/** The random scrambles asked for, each answered when the test says so. */
const asked = vi.hoisted(() => [] as (() => void)[]);
vi.mock("cubing/scramble", () => ({
  randomScrambleForEvent: () =>
    new Promise((resolve) => asked.push(() => resolve({ toString: () => "R U" }))),
}));
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));

afterEach(cleanup);

it("keeps the easy scramble when a random one arrives late", async () => {
  const hook = renderHook(({ kind }) => useScramble(kind), {
    initialProps: { kind: "random" as ScrambleKind },
  });
  await vi.waitFor(() => expect(asked).toHaveLength(1));
  hook.rerender({ kind: "easy" });
  await settle();
  const easy = hook.result.current.scramble;
  expect(easy).not.toBeNull();
  asked.forEach((answer) => answer());
  await settle();
  expect(hook.result.current.scramble).toBe(easy);
});
