import {
  applyMoves,
  DEFAULT_PROFILE,
  FACES,
  facelets,
  parseAlg,
  solvedState,
  statesEqual,
  type Face,
} from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { hexToOklab, type Lab } from "./color";
import {
  bestProfile,
  blendScan,
  cubeForProfile,
  knownColorsOf,
  profileFromScan,
  profileLooks,
} from "./profile";
import { assembleSixFaces } from "./twocorner";

const STANDARD = knownColorsOf(DEFAULT_PROFILE);
/** A cube with colors nobody sells, in a layout of its own. */
const ODD: Record<Face, Lab> = {
  U: hexToOklab("#f0f0f0"),
  D: hexToOklab("#ff66cc"),
  F: hexToOklab("#16a89a"),
  B: hexToOklab("#6a2fd0"),
  R: hexToOklab("#e8242a"),
  L: hexToOklab("#ffd000"),
};

/** A camera that sees colors darker than they are (like a dim room), plus a little noise. */
function camera(colors: Record<Face, Lab>, seed: number) {
  let s = seed;
  const next = () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return (s / 2 ** 31 - 0.5) * 0.02;
  };
  return (f: Face): Lab => {
    const c = colors[f];
    return [c[0] * 0.75 + next(), c[1] * 0.75 + next(), c[2] * 0.75 + next()];
  };
}

function scan(moves: string, colors: Record<Face, Lab>) {
  const state = applyMoves(solvedState(), parseAlg(moves));
  const see = camera(colors, 4);
  const labels = facelets(state);
  const faces = Object.fromEntries(
    FACES.map((f, i) => [f, labels.slice(i * 9, i * 9 + 9).map(see)]),
  ) as Record<Face, Lab[]>;
  const result = assembleSixFaces({ faces, mirrored: false });
  if (!result.ok) throw new Error("no cube");
  return { state, result };
}

describe("cube profiles", () => {
  it("a cube with the usual colors gets the usual layout and words", () => {
    const { state, result } = scan("R U F' L2 D", STANDARD);
    const profile = profileFromScan(result.faceColors, "p1", "speed");
    expect(profile.scheme).toEqual(DEFAULT_PROFILE.scheme);
    expect(profile.words).toBeUndefined();
    const cube = cubeForProfile(result.state, result.faceColors, profile);
    expect(cube && statesEqual(cube, state)).toBe(true);
  });

  it("a cube with other colors gets words for them, and its scans read back", () => {
    const { state, result } = scan("R U F' L2 D B2", ODD);
    const profile = profileFromScan(result.faceColors, "p2", "rainbow");
    const words = Object.values(profile.words ?? {});
    expect(words).toContain("pink");
    expect(words).toContain("purple");
    expect(words).toContain("teal");
    // Drawn in its own colors: the pink face looks pink.
    const pinkSlot = profile.scheme.D;
    expect(profile.words?.[pinkSlot]).toBe("pink");
    const cube = cubeForProfile(result.state, result.faceColors, profile);
    expect(cube && statesEqual(cube, state)).toBe(true);
  });

  it("picks the saved profile a scan fits, and none for a new cube", () => {
    const odd = profileFromScan(scan("", ODD).result.faceColors, "p2", "rainbow");
    const standardScan = scan("F R2 D'", STANDARD);
    const oddScan = scan("L' U2 B", ODD);
    expect(
      bestProfile(standardScan.result.state, standardScan.result.faceColors, [DEFAULT_PROFILE, odd])
        ?.profile.id,
    ).toBe("default");
    expect(
      bestProfile(oddScan.result.state, oddScan.result.faceColors, [DEFAULT_PROFILE, odd])?.profile
        .id,
    ).toBe("p2");
    expect(bestProfile(oddScan.result.state, oddScan.result.faceColors, [DEFAULT_PROFILE])).toBe(
      null,
    );
  });

  it("one color different (pink for orange) is a new cube; usual cubes all fit the usual one", () => {
    const orangeFace = FACES.find((f) => DEFAULT_PROFILE.scheme[f] === "orange")!;
    const PINK_FOR_ORANGE = { ...STANDARD, [orangeFace]: hexToOklab("#ff66cc") };
    const pinkScan = scan("R U2 F'", PINK_FOR_ORANGE);
    // Pink is closest to orange of the usual six, and the layout is the usual one,
    // but its words are wrong: a new cube.
    expect(bestProfile(pinkScan.result.state, pinkScan.result.faceColors, [DEFAULT_PROFILE])).toBe(
      null,
    );
    const pink = profileFromScan(pinkScan.result.faceColors, "p3", "rainbow");
    expect(pink.words?.[DEFAULT_PROFILE.scheme[orangeFace]]).toBe("pink");
    const all = [DEFAULT_PROFILE, pink];
    const again = scan("D2 L B'", PINK_FOR_ORANGE);
    expect(bestProfile(again.result.state, again.result.faceColors, all)?.profile.id).toBe("p3");
    // Usual cubes, dim or not, all fit the usual colors, not the pink cube.
    for (const moves of ["", "R U R' U'", "F2 B2 L"]) {
      const usual = scan(moves, STANDARD);
      expect(bestProfile(usual.result.state, usual.result.faceColors, all)?.profile.id).toBe(
        "default",
      );
    }
  });

  it("nudges a profile's colors toward a new scan of the same cube", () => {
    const first = scan("", ODD).result;
    const profile = profileFromScan(first.faceColors, "p2", "rainbow");
    const brighter = Object.fromEntries(
      FACES.map((f) => [
        f,
        [first.faceColors[f][0] + 0.1, first.faceColors[f][1], first.faceColors[f][2]],
      ]),
    ) as Record<Face, Lab>;
    const blended = blendScan(profile, brighter);
    const slot = profile.scheme.U;
    const before = profileLooks(profile)[slot][0];
    const after = profileLooks(blended)[slot][0];
    expect(after).toBeGreaterThan(before);
    expect(after).toBeLessThan(before + 0.1);
  });
});
