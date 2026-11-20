import {
  applyMoves,
  DEFAULT_PROFILE,
  parseAlg,
  solvedState,
  statesEqual,
  type Face,
} from "@solvepath/cube-core";
import { assembleTwoCorners, hexToOklab, profileFromScan, type Lab } from "@solvepath/vision";
import { describe, expect, it } from "vitest";
import { COLOR, cornerReadings } from "../../../../packages/vision/src/test/readings";
import { decide, DRAFT_ID } from "./decide";

/** A made-up color set nobody sells. */
const ODD: Record<Face, Lab> = {
  U: hexToOklab("#f0f0f0"),
  D: hexToOklab("#ff66cc"),
  F: hexToOklab("#22aa88"),
  B: hexToOklab("#6633cc"),
  R: hexToOklab("#ee2222"),
  L: hexToOklab("#ffcc00"),
};
const state = applyMoves(solvedState(), parseAlg("R U2 F' L D2 B R' U"));

function scan(colors: Record<Face, Lab>, mirrored: boolean | "unknown", seed = 3) {
  const result = assembleTwoCorners({
    corners: cornerReadings(state, colors, seed),
    mirrored,
    knownColors: COLOR,
  });
  if (!result.ok) throw new Error("no cube");
  return result;
}

describe("deciding which cube a scan is", () => {
  it("a cube with the usual colors: no questions", () => {
    const d = decide(scan(COLOR, "unknown"), [DEFAULT_PROFILE], "speed");
    expect(d.kind).toBe("known");
    if (d.kind === "known") {
      expect(d.profile.id).toBe("default");
      expect(statesEqual(d.cube, state)).toBe(true);
    }
  });

  it("a saved cube with other colors: no questions, even with the camera's flip unknown", () => {
    const first = scan(ODD, false, 5);
    const saved = { ...profileFromScan(first.faceColors, "odd", "rainbow") };
    const d = decide(scan(ODD, "unknown"), [DEFAULT_PROFILE, saved], "speed");
    expect(d.kind).toBe("known");
    if (d.kind === "known") {
      expect(d.profile.id).toBe("odd");
      expect(statesEqual(d.cube, state)).toBe(true);
    }
  });

  it("a new cube with the camera's flip known: a new cube to save", () => {
    const d = decide(scan(ODD, false), [DEFAULT_PROFILE], "speed");
    expect(d.kind).toBe("new");
    if (d.kind === "new") {
      expect(d.profile.id).toBe(DRAFT_ID);
      expect(statesEqual(d.cube, state)).toBe(true);
    }
  });

  it("a new cube with the flip unknown: asks, and one of the two choices is the real cube", () => {
    const d = decide(scan(ODD, "unknown"), [DEFAULT_PROFILE], "speed");
    expect(d.kind).toBe("ask");
    if (d.kind !== "ask") return;
    const [a, b] = d.choices;
    expect(a.mirrored).not.toBe(b.mirrored);
    const real = d.choices.filter((c) => statesEqual(c.state, state));
    expect(real).toHaveLength(1);
    // The question is about the color by your right hand: the two choices differ there.
    expect(a.faceColors.F).not.toEqual(b.faceColors.F);
  });
});
