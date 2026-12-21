import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
<<<<<<< HEAD
import type * as TimerPackage from "@solvepath/timer";
=======
>>>>>>> origin/main
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import "../i18n";
import { addSession, db, ensureSession, sessionSolves } from "../timer/data";
import { useTimerSettings } from "../timer/settings";
import { Timer } from "./Timer";

vi.mock("cubing/scramble", () => ({
  randomScrambleForEvent: () => Promise.resolve({ toString: () => "R U" }),
}));
<<<<<<< HEAD
const statsMade = vi.hoisted(() => vi.fn());
vi.mock("@solvepath/timer", async (original) => {
  const real = await original<typeof TimerPackage>();
  return {
    ...real,
    sessionStats: (...args: Parameters<typeof real.sessionStats>) => {
      statsMade();
      return real.sessionStats(...args);
    },
  };
});
=======
>>>>>>> origin/main
vi.mock("../timer/TimeChart", () => ({ TimeChart: () => null }));

beforeEach(async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  await db.sessions.clear();
  await db.solves.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("puts new solves in a session that's still there after one is deleted", async () => {
  const kept = await ensureSession(null);
  const deleted = (await addSession("weekend")).id;
  useTimerSettings.getState().set({ sessionId: deleted, holdMs: 0 });
  render(
    <MemoryRouter>
      <Timer />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Delete this session" }));
  fireEvent.click(screen.getByRole("button", { name: "Yes, delete it" }));
  await waitFor(() => expect(useTimerSettings.getState().sessionId).toBe(kept));

  await waitFor(() => expect(document.body.textContent).toContain("R U"));
  for (const key of [" ", "a"]) {
    await act(() => Promise.resolve(fireEvent.keyDown(document.body, { key })));
    await act(() => Promise.resolve(fireEvent.keyUp(document.body, { key })));
  }
  await waitFor(async () => expect(await sessionSolves(kept)).toHaveLength(1));
});
<<<<<<< HEAD

it("doesn't work the stats out again while the clock runs", async () => {
  const session = await ensureSession(null);
  useTimerSettings.getState().set({ sessionId: session, holdMs: 0, focus: false });
  render(
    <MemoryRouter>
      <Timer />
    </MemoryRouter>,
  );
  await waitFor(() => expect(document.body.textContent).toContain("R U"));
  await act(() => Promise.resolve(fireEvent.keyDown(document.body, { key: " " })));
  await act(() => Promise.resolve(fireEvent.keyUp(document.body, { key: " " })));
  const clock = () => screen.getByTestId("timer-time").textContent;
  await waitFor(() => expect(clock()).not.toBe("0.00"));
  const [time, made] = [clock(), statsMade.mock.calls.length];
  await waitFor(() => expect(clock()).not.toBe(time));
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));
  expect(statsMade.mock.calls.length).toBe(made);
});
=======
>>>>>>> origin/main
