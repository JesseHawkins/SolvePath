import fc from "fast-check";
import {
  applyMoves,
  CENTER_STICKERS,
  CORNER_STICKERS,
  DEFAULT_PROFILE,
  OPPOSITE_FACE,
  FACES,
  facelets,
  ORIENTATIONS,
  solvedState,
  statesEqual,
  type CubeState,
  type Face,
} from "@solvepath/cube-core";
import { faceMoves } from "../../cube-core/src/test/arbitraries";
import { describe, expect, it } from "vitest";
import { hexToOklab, type Lab } from "./color";
import {
  assembleSixFaces,
  assembleTwoCorners,
  heldColors,
  secondCornerColors,
  TOP_NEIGHBOR,
  type CornerReading,
} from "./twocorner";

const COLOR = Object.fromEntries(
  FACES.map((f) => [f, hexToOklab(DEFAULT_PROFILE.displayColors[DEFAULT_PROFILE.scheme[f]])]),
) as Record<Face, Lab>;

/** A little made-up camera noise, the same every run. */
function noisy(seed: number) {
  let s = seed;
  const next = () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return (s / 2 ** 31 - 0.5) * 0.02;
  };
  return (c: Lab): Lab => [c[0] + next(), c[1] + next(), c[2] + next()];
}

/** The ways the cube can be turned so the opposite corner faces the camera. */
const TURNS = ORIENTATIONS.filter((o) => {
  const moved = applyMoves(solvedState(), o.rotation);
  return CORNER_STICKERS[6]!.includes(moved[CORNER_STICKERS[0]![0]!]!);
}).map((o) => o.rotation);

/** What the camera would read of the three faces around UFR. */
function view(state: CubeState, noise: (c: Lab) => Lab): Lab[] {
  return facelets(state)
    .slice(0, 27)
    .map((f) => noise(COLOR[f]));
}

function readings(state: CubeState, turn: number, seed: number): [CornerReading, CornerReading] {
  const noise = noisy(seed);
  const first = view(state, noise);
  const second = view(applyMoves(state, TURNS[turn]!), noise);
  return [
    { normal: first, flipped: first },
    { normal: second, flipped: second },
  ];
}

const turned = <T>(f: readonly T[]): T[] => [6, 3, 0, 7, 4, 1, 8, 5, 2].map((i) => f[i]!);

describe("assembleTwoCorners", () => {
  it("finds exactly three ways to show the opposite corner", () => {
    expect(TURNS).toHaveLength(3);
  });

  it("reads back any real cube from two corner views, however the cube was turned", () => {
    fc.assert(
      fc.property(
        faceMoves(),
        fc.integer({ min: 0, max: 2 }),
        fc.integer(),
        (moves, turn, seed) => {
          const state = applyMoves(solvedState(), moves);
          const result = assembleTwoCorners({
            corners: readings(state, turn, seed),
            mirrored: false,
          });
          expect(result.ok).toBe(true);
          if (!result.ok) return;
          expect(statesEqual(result.state, state)).toBe(true);
          expect(result.unsure).toBe(false);
        },
      ),
      { numRuns: 40 },
    );
  });

  it("isn't thrown by a center cap with a logo (it reads grey)", () => {
    const state = applyMoves(solvedState(), [
      { family: "R", amount: 1 },
      { family: "U", amount: 1 },
      { family: "F", amount: 3 },
      { family: "L", amount: 2 },
      { family: "D", amount: 1 },
    ]);
    const corners = readings(state, 1, 7);
    const grey: Lab = [0.7, 0, 0];
    const logo = (r: CornerReading): CornerReading => {
      const normal = [...r.normal];
      normal[4] = grey; // U center
      return { normal, flipped: normal };
    };
    const result = assembleTwoCorners({ corners: [logo(corners[0]), corners[1]], mirrored: false });
    expect(result.ok && statesEqual(result.state, state)).toBe(true);
  });

  it("uses an extra face picture, turned any way, in place of a bad corner reading", () => {
    const state = applyMoves(solvedState(), [
      { family: "F", amount: 1 },
      { family: "R", amount: 1 },
      { family: "U", amount: 3 },
      { family: "B", amount: 1 },
    ]);
    const corners = readings(state, 2, 3);
    // Spoil two stickers on the second view's R face (glare, a finger): read as the wrong colors.
    const second = [...corners[1].normal];
    second[10] = COLOR.U;
    second[16] = COLOR.L;
    const spoiled: [CornerReading, CornerReading] = [
      corners[0],
      { normal: second, flipped: second },
    ];
    // Which face of the held cube that was: the second view's R facelets, as first-view positions.
    const moved = applyMoves(solvedState(), TURNS[2]!);
    const face = FACES[Math.floor(moved[9 + 4]! / 9)]!;
    const truth = facelets(state).slice(FACES.indexOf(face) * 9, FACES.indexOf(face) * 9 + 9);
    const samples = turned(turned(truth.map((f) => COLOR[f])));
    const result = assembleTwoCorners({
      corners: spoiled,
      extras: [{ face, samples }],
      mirrored: false,
    });
    expect(result.ok && statesEqual(result.state, state)).toBe(true);
  });

  describe("secondCornerColors", () => {
    const centersOf = (held: CubeState) =>
      (["U", "R", "F"] as const).map(
        (spot) => FACES[Math.floor(held[CENTER_STICKERS[spot]]! / 9)]!,
      );
    const holds = ORIENTATIONS.map((o) => centersOf(applyMoves(solvedState(), o.rotation)));

    it("shows the three opposite faces, in a way a real cube can be held", () => {
      for (const first of holds) {
        const want = secondCornerColors(
          first.map((f) => COLOR[f]) as [Lab, Lab, Lab],
          COLOR,
          Object.fromEntries(FACES.map((f) => [f, f])) as Record<Face, Face>,
        );
        expect(want[0]).toBe(OPPOSITE_FACE[first[0]!]);
        expect([...want].sort()).toEqual(first.map((f) => OPPOSITE_FACE[f]).sort());
        expect(holds.some((h) => h.join() === want.join())).toBe(true);
      }
    });

    it("isn't fooled by a red that looks orange (warm light)", () => {
      // White on top, red at the lower right, green at the lower left; red reads 70% orange.
      const red = COLOR.R.map((v, i) => 0.3 * v + 0.7 * COLOR.L[i]!) as Lab;
      const names = DEFAULT_PROFILE.scheme;
      expect(secondCornerColors([COLOR.U, red, COLOR.F], COLOR, names)).toEqual(
        secondCornerColors([COLOR.U, COLOR.R, COLOR.F], COLOR, names),
      );
    });
  });

  describe("six faces straight on (low light)", () => {
    it("knows which side is on top of each face, from the cube model", () => {
      // The usual picture of a cube laid flat: the top's top edge is the back, the
      // bottom's is the front, and the four sides have the top above them.
      expect(TOP_NEIGHBOR).toEqual({ U: "B", R: "U", F: "U", D: "F", L: "U", B: "U" });
    });

    const mirror = <T>(f: readonly T[]) => [2, 1, 0, 5, 4, 3, 8, 7, 6].map((i) => f[i]!);
    const shown = (state: CubeState, flipped: boolean, seed: number) => {
      const noise = noisy(seed);
      const letters = facelets(state);
      return Object.fromEntries(
        FACES.map((f, i) => {
          const face = letters.slice(i * 9, i * 9 + 9).map((l) => noise(COLOR[l]));
          return [f, flipped ? mirror(face) : face];
        }),
      ) as Record<Face, Lab[]>;
    };

    it("reads back any real cube from six faces", () => {
      fc.assert(
        fc.property(faceMoves(), fc.boolean(), fc.integer(), (moves, flipped, seed) => {
          const state = applyMoves(solvedState(), moves);
          const result = assembleSixFaces({
            faces: shown(state, flipped, seed),
            mirrored: flipped,
          });
          expect(result.ok && statesEqual(result.state, state)).toBe(true);
          expect(result.ok && result.unsure).toBe(false);
        }),
        { numRuns: 30 },
      );
    });

    it("works out a flipped camera by itself, with the usual colors", () => {
      const state = applyMoves(solvedState(), [
        { family: "R", amount: 1 },
        { family: "U", amount: 2 },
        { family: "F", amount: 3 },
      ]);
      for (const flipped of [false, true]) {
        const result = assembleSixFaces({
          faces: shown(state, flipped, 5),
          mirrored: "unknown",
          knownColors: COLOR,
        });
        expect(result.ok && statesEqual(result.state, state)).toBe(true);
        expect(result.ok && result.mirrored).toBe(flipped);
      }
    });

    it("names every center's color from the first corner's three", () => {
      for (const o of ORIENTATIONS) {
        const held = applyMoves(solvedState(), o.rotation);
        const centerOf = (f: Face) => FACES[Math.floor(held[CENTER_STICKERS[f]]! / 9)]!;
        const names = Object.fromEntries(FACES.map((f) => [f, f])) as Record<Face, Face>;
        const colors = heldColors(
          [COLOR[centerOf("U")], COLOR[centerOf("R")], COLOR[centerOf("F")]],
          COLOR,
          names,
        );
        for (const f of FACES) expect(colors[f]).toBe(centerOf(f));
      }
    });
  });
});
