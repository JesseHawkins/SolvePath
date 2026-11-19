/**
 * Popped cubes, tap-to-fix, and the mirror question (M4 validation).
 *
 * A popped cube (a corner twisted in place, an edge flipped, two pieces
 * swapped) can't be made from solved by legal moves. To test the message
 * for it, we take a real cube (made by moves) and do to its pieces what
 * popping does to a real one: twist one corner, or flip one edge, in place.
 * This is test-only: the app never builds such a cube (see M04.md).
 */
import fc from "fast-check";
import {
  applyMoves,
  CENTER_STICKERS,
  CORNER_STICKERS,
  cubieFromStickers,
  DEFAULT_PROFILE,
  diagnoseFacelets,
  FACES,
  facelets,
  ORIENTATIONS,
  solvedState,
  statesEqual,
  stickersFromCubie,
  type CubeState,
  type CubieState,
  type Face,
} from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { faceMoves } from "../../cube-core/src/test/arbitraries";
import { hexToOklab, type Lab } from "./color";
import {
  assembleSixFaces,
  assembleTwoCorners,
  refit,
  takeMirrorAnswer,
  type CornerReading,
  type ScanAnswer,
} from "./twocorner";

const COLOR = Object.fromEntries(
  FACES.map((f) => [f, hexToOklab(DEFAULT_PROFILE.displayColors[DEFAULT_PROFILE.scheme[f]])]),
) as Record<Face, Lab>;

function noisy(seed: number) {
  let s = seed;
  const next = () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return (s / 2 ** 31 - 0.5) * 0.02;
  };
  return (c: Lab): Lab => [c[0] + next(), c[1] + next(), c[2] + next()];
}

/** The six faces shown straight on, as the camera reads them. */
function shown(labels: readonly Face[], seed: number) {
  const noise = noisy(seed);
  return Object.fromEntries(
    FACES.map((f, i) => [f, labels.slice(i * 9, i * 9 + 9).map((l) => noise(COLOR[l]))]),
  ) as Record<Face, Lab[]>;
}

const scan = (labels: readonly Face[], seed = 1): ScanAnswer => {
  const result = assembleSixFaces({ faces: shown(labels, seed), mirrored: false });
  if (!result.ok) throw new Error("no cube");
  return result;
};

const scrambled = () =>
  applyMoves(solvedState(), [
    { family: "R", amount: 1 },
    { family: "U", amount: 2 },
    { family: "F", amount: 3 },
    { family: "L", amount: 1 },
    { family: "D", amount: 1 },
    { family: "B", amount: 2 },
  ]);

/** What popping does to a real cube's pieces (test-only, see the note at the top). */
function popped(state: CubeState, change: (c: CubieState) => void): Face[] {
  const cubie = cubieFromStickers(state);
  const copy: CubieState = {
    cp: [...cubie.cp],
    co: [...cubie.co],
    ep: [...cubie.ep],
    eo: [...cubie.eo],
    centers: [...cubie.centers],
  };
  change(copy);
  return facelets(stickersFromCubie(copy));
}

describe("popped cubes", () => {
  it("says a corner is twisted, and which one", () => {
    for (let spot = 0; spot < 8; spot++) {
      const labels = popped(scrambled(), (c) => (c.co[spot] = (c.co[spot]! + 1) % 3));
      expect(scan(labels).popped).toEqual({ kind: "twisted-corner" });
    }
  });

  it("says an edge is flipped, and which one", () => {
    for (let spot = 0; spot < 12; spot++) {
      const labels = popped(scrambled(), (c) => (c.eo[spot] = 1 - c.eo[spot]!));
      expect(scan(labels).popped).toEqual({ kind: "flipped-edge" });
    }
  });

  it("says two pieces are swapped", () => {
    const labels = popped(scrambled(), (c) => {
      [c.ep[0], c.ep[1]] = [c.ep[1]!, c.ep[0]!];
    });
    expect(scan(labels).popped).toEqual({ kind: "swapped-pieces" });
  });

  it("never calls a real cube popped", () => {
    fc.assert(
      fc.property(faceMoves(), fc.integer(), (moves, seed) => {
        const state = applyMoves(solvedState(), moves);
        const answer = scan(facelets(state), seed);
        expect(answer.popped).toBeNull();
        expect(statesEqual(answer.state, state)).toBe(true);
      }),
      { numRuns: 60 },
    );
  });
});

describe("tap-to-fix", () => {
  it("keeps a real cube with the tapped sticker in the color the user picked", () => {
    const answer = scan(facelets(scrambled()));
    const centers = new Set<number>(Object.values(CENTER_STICKERS));
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 53 }).filter((p) => !centers.has(p)),
        fc.constantFrom(...FACES),
        (pos, face) => {
          const fixed = refit(answer, { [pos]: face });
          expect(facelets(fixed.state)[pos]).toBe(face);
          expect(diagnoseFacelets(facelets(fixed.state)).ok).toBe(true);
        },
      ),
      { numRuns: 60 },
    );
  });

  it("fixes a misread sticker's whole piece when the user taps the right color", () => {
    const state = scrambled();
    const truth = facelets(state);
    // Make one corner sticker read clearly as another color (a strong reflection, say),
    // so the scan picks the wrong corner piece or twist.
    const pos = 0;
    const wrong = FACES.find((f) => f !== truth[pos] && f !== truth[2] && f !== truth[9])!;
    const faces = shown(truth, 3);
    faces.U[pos] = COLOR[wrong];
    const result = assembleSixFaces({ faces, mirrored: false });
    if (!result.ok) throw new Error("no cube");
    const fixed = refit(result, { [pos]: truth[pos]! });
    expect(statesEqual(fixed.state, state)).toBe(true);
    expect(fixed.doubtful).not.toContain(pos);
  });
});

/** The ways the cube can be turned so the opposite corner faces the camera. */
const TURNS = ORIENTATIONS.filter((o) => {
  const moved = applyMoves(solvedState(), o.rotation);
  return CORNER_STICKERS[6]!.includes(moved[CORNER_STICKERS[0]![0]!]!);
}).map((o) => o.rotation);

/**
 * A corner picture read as if the camera had flipped it: the mirror image through the
 * corner. That swaps the right and front faces (each flipped left to right) and flips
 * the top across its diagonal through the corner.
 */
function mirrorCorner(reading: readonly Lab[]): Lab[] {
  const row = [2, 1, 0, 5, 4, 3, 8, 7, 6];
  const top = [0, 3, 6, 1, 4, 7, 2, 5, 8];
  return [
    ...top.map((i) => reading[i]!),
    ...row.map((i) => reading[18 + i]!),
    ...row.map((i) => reading[9 + i]!),
  ];
}

function cornerReadings(
  state: CubeState,
  colors: Record<Face, Lab>,
  seed: number,
): [CornerReading, CornerReading] {
  const noise = noisy(seed);
  const view = (s: CubeState) =>
    facelets(s)
      .slice(0, 27)
      .map((f) => noise(colors[f]));
  const read = (s: CubeState): CornerReading => {
    const normal = view(s);
    return { normal, flipped: mirrorCorner(normal) };
  };
  return [read(state), read(applyMoves(state, TURNS[1]!))];
}

describe("the mirror question for new colors", () => {
  // A made-up color set nobody sells, so the standard colors can't settle the flip.
  const ODD: Record<Face, Lab> = {
    U: hexToOklab("#f0f0f0"),
    D: hexToOklab("#ff66cc"),
    F: hexToOklab("#22aa88"),
    B: hexToOklab("#6633cc"),
    R: hexToOklab("#ee2222"),
    L: hexToOklab("#ffcc00"),
  };

  it("offers the mirror image when the colors can't settle it, and one of the two is real", () => {
    const state = scrambled();
    const result = assembleTwoCorners({
      corners: cornerReadings(state, ODD, 2),
      mirrored: "unknown",
    });
    if (!result.ok || !result.mirrorAnswer) throw new Error("expected two answers");
    const picked = takeMirrorAnswer(result);
    expect(picked.mirrorAnswer).toBeNull();
    expect(picked.mirrored).not.toBe(result.mirrored);
    const real = [result, picked].filter((a) => statesEqual(a.state, state));
    expect(real).toHaveLength(1);
  });

  it("doesn't ask when the usual colors settle it", () => {
    const state = scrambled();
    const result = assembleTwoCorners({
      corners: cornerReadings(state, COLOR, 2),
      mirrored: "unknown",
      knownColors: COLOR,
    });
    expect(result.ok && result.mirrorAnswer).toBeNull();
    expect(result.ok && statesEqual(result.state, state)).toBe(true);
  });

  it("doesn't ask in a six-sides scan (the layout settles it there)", () => {
    const result = assembleSixFaces({
      faces: shown(facelets(scrambled()), 2),
      mirrored: "unknown",
    });
    expect(result.ok && result.mirrorAnswer).toBeNull();
  });
});
