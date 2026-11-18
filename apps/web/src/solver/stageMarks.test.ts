import { applyMoves, parseAlg, solvedState } from "@solvepath/cube-core";
import { solve } from "@solvepath/solvers";
import { describe, expect, it } from "vitest";
import { placesFor, markedPlaces, toggleMarks } from "../cube3d/marks";
import { stageMarks } from "./stageMarks";

const cube = applyMoves(solvedState(), parseAlg("R U R' F2 D L' B U2 R2 F' L D' B2 U F'"));

describe("stage marks", () => {
  it("marks the pieces of each F2L pair, and the edges of the cross", () => {
    const plan = solve(cube, { method: "cfop", goal: "solved", startFace: "D", timeMs: 100 });
    plan.stages.forEach((stage, i) => {
      const marks = stageMarks(cube, plan, i);
      const ids = Object.keys(marks).length;
      // A pair: its corner and edge (some cases start with one of them already in place).
      if (stage.kind === "f2l" && stage.moves.length > 0) expect([2, 3, 5]).toContain(ids);
      if (stage.kind === "cross") expect(ids % 2).toBe(0);
      if (stage.kind === "oll" || stage.kind === "hold") expect(ids).toBe(0);
    });
  });

  it("marks the swapped pieces of a T Perm", () => {
    // A cube with only a T Perm left (from solved, by legal moves).
    const tperm = parseAlg("R U R' U' R' F R2 U' R' U' R U R' F'");
    const start = applyMoves(solvedState(), tperm);
    const plan = solve(start, { method: "cfop", goal: "solved", startFace: "D", timeMs: 100 });
    const pll = plan.stages.findIndex((s) => s.kind === "pll");
    const marks = stageMarks(start, plan, pll);
    // Two corners (3 stickers each) and two edges (2 each), in four different colors.
    expect(Object.keys(marks)).toHaveLength(10);
    expect(new Set(Object.values(marks).map((m) => m.color)).size).toBe(4);
  });
});

describe("marks follow pieces", () => {
  it("marks a whole piece, and the marks move with it", () => {
    const marks = toggleMarks({}, placesFor("piece", 8), { color: "pink", pattern: "ring" });
    expect(Object.keys(marks)).toHaveLength(3);
    const turned = applyMoves(solvedState(), parseAlg("R"));
    const places = markedPlaces(turned, marks);
    expect(places).toHaveLength(3);
    expect(places).not.toEqual(markedPlaces(solvedState(), marks));
    // The same mark again takes it off.
    expect(toggleMarks(marks, placesFor("piece", 8), { color: "pink", pattern: "ring" })).toEqual(
      {},
    );
  });

  it("marks one sticker, or a whole side", () => {
    expect(placesFor("sticker", 20)).toEqual([20]);
    expect(placesFor("side", 20)).toHaveLength(9);
    expect(placesFor("piece", 4)).toEqual([4]);
  });
});
