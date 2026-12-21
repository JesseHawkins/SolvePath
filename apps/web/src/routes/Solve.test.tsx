/** The plan on the Solve page always belongs to the cube on the page. */
import "fake-indexeddb/auto";
import { applyMoves, faceletString, parseAlg, solvedState } from "@solvepath/cube-core";
import { solve, type SolvePlan } from "@solvepath/solvers";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import "../i18n";
import { useSavedCube } from "../solver/savedCube";
import { Solve } from "./Solve";

/** The solver answers when the test says so. */
const waiting = vi.hoisted(() => ({ answer: () => {} }));
vi.mock("../solver/client", () => {
  const api = {
    solve: (...args: Parameters<typeof solve>) =>
      new Promise<SolvePlan>((resolve) => {
        waiting.answer = () => resolve(solve(...args));
      }),
  };
  return { solver: () => api, askSolver: <T,>(ask: (s: typeof api) => T) => ask(api) };
});

const CUBE = "R U F' L2";
const visit = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Solve />
    </MemoryRouter>,
  );
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const answer = () =>
  act(async () => {
    waiting.answer();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
const shown = () => screen.getByTestId("cube-view").dataset.facelets;
const following = () => screen.queryByTestId("solve-follow") !== null;

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  Element.prototype.scrollIntoView = () => {};
  useSavedCube.getState().loadScan(CUBE);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("follows the plan for the cube on the page", async () => {
  visit("/solve");
  press("Solve it");
  await answer();
  expect(following()).toBe(true);
  expect(shown()).toBe(faceletString(applyMoves(solvedState(), parseAlg(CUBE))));
});

it("drops the answer if the cube changed while the solver was thinking", async () => {
  visit("/solve");
  press("Solve it");
  press("Reset");
  await answer();
  expect(following()).toBe(false);
  expect(useSavedCube.getState().follow).toBeNull();
  expect(shown()).toBe(faceletString(solvedState()));
  expect(screen.getByRole("button", { name: "Solve it" })).toHaveProperty("disabled", false);
});

it("doesn't bring back a plan for a cube that has changed since", async () => {
  visit("/solve");
  press("Solve it");
  await answer();
  cleanup();
  visit("/solve?pattern=checkerboard");
  press("Reset");
  cleanup();
  visit("/solve");
  expect(following()).toBe(false);
});
