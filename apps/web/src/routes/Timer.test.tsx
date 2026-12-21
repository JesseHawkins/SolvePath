import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import "../i18n";
import { addSession, db, ensureSession, sessionSolves } from "../timer/data";
import { useTimerSettings } from "../timer/settings";
import { Timer } from "./Timer";

vi.mock("cubing/scramble", () => ({
  randomScrambleForEvent: () => Promise.resolve({ toString: () => "R U" }),
}));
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
