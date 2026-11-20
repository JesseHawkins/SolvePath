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
  cubieFromStickers,
  diagnoseFacelets,
  FACES,
  facelets,
  solvedState,
  statesEqual,
  stickersFromCubie,
  type CubeState,
  type CubieState,
  type Face,
} from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { faceMoves } from "../../cube-core/src/test/arbitraries";
import { COLOR, cornerReadings, noisy } from "./test/readings";
import { hexToOklab, type Lab } from "./color";
import { poppedFromFacelets, type Popped } from "./pieces";
import {
  assembleSixFaces,
  assembleTwoCorners,
  refit,
  takeMirrorAnswer,
  type ScanAnswer,
} from "./twocorner";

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

/**
 * The fix the scan suggests makes a real, solvable cube, and it names what the review
 * shows: the piece's colors are the colors on its squares in the scanned cube.
 */
function checkFix(answer: ScanAnswer, kind: Popped["kind"]) {
  const p = answer.popped;
  expect(p?.kind).toBe(kind);
  if (!p) return;
  expect(diagnoseFacelets(facelets(stickersFromCubie(p.fixed))).ok).toBe(true);
  const seen = facelets(answer.state);
  expect(p.positions.map((pos) => seen[pos])).toEqual(p.pieces.flat());
  // Doing what the words say gives the fixed cube: the `from` sticker ends up on the
  // square where the `to` sticker was (a flip swaps an edge's two stickers).
  const after = facelets(stickersFromCubie(p.fixed));
  const squares = p.pieces.flatMap((piece, k) => piece.map((face) => ({ k, face })));
  if (p.from === null) {
    expect(after[p.positions[0]!]).toBe(p.pieces[0]![1]);
  } else {
    const k = p.kind === "swapped-pieces" ? 1 : 0;
    const where = squares.findIndex((q) => q.k === k && q.face === p.to);
    expect(after[p.positions[where]!]).toBe(p.from);
  }
}

describe("popped cubes", () => {
  it("says a corner is twisted, and a corner to turn back that makes it solvable", () => {
    for (let spot = 0; spot < 8; spot++) {
      for (const turn of [1, 2]) {
        const labels = popped(scrambled(), (c) => (c.co[spot] = (c.co[spot]! + turn) % 3));
        const answer = scan(labels);
        checkFix(answer, "twisted-corner");
        // Turning the popped corner itself back is also a fix, and goes the way we say
        // when we pick that corner: the first-place sticker moves where `to` is.
        const p = answer.popped!;
        expect(p.from).toBe(p.pieces[0]![0]);
        expect(p.pieces[0]).toContain(p.to);
        expect(p.to).not.toBe(p.from);
      }
    }
  });

  it("says an edge is flipped, and an edge to flip that makes it solvable", () => {
    for (let spot = 0; spot < 12; spot++) {
      const labels = popped(scrambled(), (c) => (c.eo[spot] = 1 - c.eo[spot]!));
      checkFix(scan(labels), "flipped-edge");
    }
  });

  it("says two pieces are swapped, and two edges to swap that make it solvable", () => {
    for (const [a, b] of [
      [0, 1],
      [3, 7],
      [5, 10],
    ] as const) {
      const labels = popped(scrambled(), (c) => {
        [c.ep[a], c.ep[b]] = [c.ep[b]!, c.ep[a]!];
      });
      const answer = scan(labels);
      checkFix(answer, "swapped-pieces");
      expect(answer.popped?.pieces).toHaveLength(2);
    }
    const corners = popped(scrambled(), (c) => {
      [c.cp[2], c.cp[6]] = [c.cp[6]!, c.cp[2]!];
    });
    checkFix(scan(corners), "swapped-pieces");
  });

  it("a cube typed in: the same fix, on the squares as typed", () => {
    const cases: ((c: CubieState) => void)[] = [
      (c) => (c.co[4] = (c.co[4]! + 2) % 3),
      (c) => (c.eo[9] = 1 - c.eo[9]!),
      (c) => ([c.ep[2], c.ep[6]] = [c.ep[6]!, c.ep[2]!]),
    ];
    for (const change of cases) {
      const labels = popped(scrambled(), change);
      const p = poppedFromFacelets(labels);
      expect(p).not.toBeNull();
      if (!p) continue;
      expect(diagnoseFacelets(facelets(stickersFromCubie(p.fixed))).ok).toBe(true);
      expect(p.positions.map((pos) => labels[pos])).toEqual(p.pieces.flat());
    }
    expect(poppedFromFacelets(facelets(scrambled()))).toBeNull();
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

  it("keeps the other-way answer for a new cube, even when someone else's colors picked one", () => {
    const state = scrambled();
    const result = assembleTwoCorners({
      corners: cornerReadings(state, ODD, 2),
      mirrored: "unknown",
      knownColors: COLOR,
    });
    if (!result.ok || !result.flipped) throw new Error("expected the other-way answer");
    const other = takeMirrorAnswer(result, result.flipped);
    expect(other.mirrored).not.toBe(result.mirrored);
    expect(other.flipped).toBeNull();
    const real = [result, other].filter((a) => statesEqual(a.state, state));
    expect(real).toHaveLength(1);
  });

  it("doesn't ask in a six-sides scan (the layout settles it there)", () => {
    const result = assembleSixFaces({
      faces: shown(facelets(scrambled()), 2),
      mirrored: "unknown",
    });
    expect(result.ok && result.mirrorAnswer).toBeNull();
  });
});
