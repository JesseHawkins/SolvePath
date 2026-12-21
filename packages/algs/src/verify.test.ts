/**
 * Proves every algorithm in data/ does what its case says (PLAN.md 7.2).
 * CI fails on any mismatch. The checks never trust the algorithm alone:
 * each case must also match the source's own setup and a full count of the
 * cases that exist (cases.test.ts). OLL, PLL and CMLL cases must match the
 * source's picture too. F2L has no picture and no second source yet.
 */
import {
  applyMoves,
  compose,
  cubieFromStickers,
  facelets,
  invertMoves,
  parseAlg,
  solvedState,
  type CubeState,
  type CubieState,
  type Face,
} from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import {
  allF2lKeys,
  allOllKeys,
  allPllKeys,
  caseOf,
  f2lKey,
  firstTwoLayersSolved,
  multiply,
  ollKey,
  othersSolved,
  pllKey,
  setupState,
  SOLVED_F2L,
  SOLVED_OLL,
  SOLVED_PLL,
} from "./cases";
import { cmllCaseOf, cmllKey, isCmllAlg, SOLVED_CMLL } from "./cmll";
import {
  BEGINNER,
  CMLL,
  F2L,
  OLL,
  PLL,
  TWO_LOOK,
  caseById,
  type CaseEntry,
  type CmllEntry,
} from "./data";

const cubie = (s: CubeState) => cubieFromStickers(s);
const uTurn = (n: number) =>
  applyMoves(solvedState(), n === 0 ? [] : [{ family: "U", amount: n as 1 | 2 | 3 }]);

/** The key for an algorithm's case in its set, or a reason it isn't a case of that set. */
function keyOf(set: CaseEntry["set"], alg: string): string {
  const c = cubie(caseOf(alg));
  if (set === "f2l") {
    if (!othersSolved(c)) return "breaks other F2L pieces";
    return f2lKey(c);
  }
  if (!firstTwoLayersSolved(c)) return "breaks the first two layers";
  if (set === "oll") return ollKey(c);
  if (ollKey(c) !== SOLVED_OLL) return "changes how the top is turned";
  return pllKey(c);
}
const keyOfSetup = (set: CaseEntry["set"], setup: string) => {
  const c = cubie(setupState(setup));
  return set === "oll" ? ollKey(c) : set === "pll" ? pllKey(c) : f2lKey(c);
};

// ---- The sources' pictures: the top face, then the top row of each side, as seen from outside ----
const PICTURE_SPOTS = {
  us: [0, 1, 2, 3, 4, 5, 6, 7, 8],
  ur: [9, 10, 11],
  uf: [18, 19, 20],
  ul: [36, 37, 38],
  ub: [45, 46, 47],
} as const;
const SIDE_FACE = { ur: "R", uf: "F", ul: "L", ub: "B" } as const;

function pictureMatches(entry: CaseEntry, state: CubeState): boolean {
  const pic = entry.picture!;
  const wanted = new Map<number, string>();
  if (entry.set === "oll") {
    for (const [k, spots] of Object.entries(PICTURE_SPOTS)) {
      spots.forEach((pos, i) => wanted.set(pos, pic[k as keyof typeof pic][i] === "y" ? "U" : "-"));
    }
  } else {
    // Each side's center letter names that side's color.
    const faceOf = new Map<string, Face>([["y", "U"]]);
    for (const [k, f] of Object.entries(SIDE_FACE)) faceOf.set(pic[k as keyof typeof pic][4]!, f);
    for (const [k, spots] of Object.entries(PICTURE_SPOTS)) {
      spots.forEach((pos, i) => wanted.set(pos, faceOf.get(pic[k as keyof typeof pic][i]!)!));
    }
  }
  for (let before = 0; before < 4; before++) {
    for (let after = 0; after < 4; after++) {
      const seen = facelets(compose(uTurn(before), compose(state, uTurn(after))));
      const ok = [...wanted].every(([pos, want]) =>
        entry.set === "oll" ? (seen[pos] === "U" ? "U" : "-") === want : seen[pos] === want,
      );
      if (ok) return true;
    }
  }
  return false;
}

for (const [label, entries, all, solved] of [
  ["OLL", OLL, allOllKeys(), SOLVED_OLL],
  ["PLL", PLL, allPllKeys(), SOLVED_PLL],
  ["F2L", F2L, allF2lKeys(), SOLVED_F2L],
] as const) {
  describe(`${label} data`, () => {
    it("has one entry for every case that exists, and no two alike", () => {
      const keys = entries.map((e) => keyOfSetup(e.set, e.setup));
      expect(new Set(keys).size).toBe(entries.length);
      expect(new Set(keys)).toEqual(new Set([...all].filter((k) => k !== solved)));
    });

    for (const entry of entries) {
      it(`${entry.id}: every algorithm solves the source's own case`, () => {
        const want = keyOfSetup(entry.set, entry.setup);
        expect(want).not.toBe(solved);
        expect(entry.algs.length).toBeGreaterThan(0);
        expect(entry.algs.filter((a) => a.default)).toHaveLength(1);
        for (const alg of entry.algs) {
          expect(alg.source).toMatch(/^https:\/\//);
          expect(keyOf(entry.set, alg.moves), alg.moves).toBe(want);
        }
        if (entry.picture) {
          expect(pictureMatches(entry, caseOf(entry.algs[0]!.moves))).toBe(true);
        }
      });
    }
  });
}

describe("the pictures check is real", () => {
  it("each OLL and PLL picture matches its own case and no other", () => {
    for (const set of [OLL, PLL]) {
      const states = set.map((e) => caseOf(e.algs[0]!.moves));
      for (const entry of set) {
        const matches = states.filter((st) => pictureMatches(entry, st));
        expect(matches, entry.id).toHaveLength(1);
      }
    }
  });
});

describe("checks catch a typo", () => {
  it("rejects algorithms with one move turned the other way", () => {
    // A quarter turn swaps direction; a half turn becomes a quarter turn.
    const change = (move: string) =>
      move.endsWith("2") ? move.slice(0, -1) : move.endsWith("'") ? move.slice(0, -1) : move + "'";
    for (const id of ["pll.t", "oll.27", "f2l.1", "f2l.30"]) {
      const entry = caseById(id)!;
      const moves = entry.algs[0]!.moves.split(" ");
      const want = keyOfSetup(entry.set, entry.setup);
      moves.forEach((move, at) => {
        // A top turn at the very start is the free turn the key ignores (and at the end, for PLL).
        const free =
          move.startsWith("U") && (at === 0 || (entry.set === "pll" && at === moves.length - 1));
        if (free) return;
        const typo = moves.map((m, i) => (i === at ? change(m) : m)).join(" ");
        expect(keyOf(entry.set, typo), typo).not.toBe(want);
      });
    }
  });
});

describe("2-look data", () => {
  const eoKey = (c: CubieState) =>
    [0, 1, 2, 3]
      .map((u) => {
        const turned = multiply(c, cubie(uTurn(u)));
        return [0, 1, 2, 3].map((i) => turned.eo[i]).join("");
      })
      .sort()[0]!;

  it("edge orientation: three cases (line, L, dot), each kept apart and the first two layers kept", () => {
    const keys = TWO_LOOK.edgeOrientation.map((a) => {
      const c = cubie(caseOf(a.moves));
      expect(firstTwoLayersSolved(c)).toBe(true);
      expect(a.source).toMatch(/^https:\/\//);
      return eoKey(c);
    });
    // Every edge orientation a real top layer can have: even flips, up to a top turn.
    const all = new Set(
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
        .map((bits) => [0, 1, 2, 3].map((i) => (bits >> i) & 1))
        .filter((eo) => eo.reduce((a, b) => a + b, 0) % 2 === 0)
        .map((eo) => {
          const c = cubie(solvedState());
          eo.forEach((v, i) => (c.eo[i] = v));
          return eoKey(c);
        }),
    );
    expect(all.size - 1).toBe(3);
    expect(new Set(keys)).toEqual(new Set([...all].filter((k) => k !== "0000")));
  });

  it("corner orientation: the seven OLL cases with all edges turned right", () => {
    const ocll = new Set(
      OLL.filter((e) =>
        cubie(caseOf(e.algs[0]!.moves))
          .eo.slice(0, 4)
          .every((v) => v === 0),
      ).map((e) => e.id),
    );
    expect(ocll.size).toBe(7);
    expect(new Set(TWO_LOOK.cornerOrientation.map((a) => a.oll))).toEqual(ocll);
    for (const a of TWO_LOOK.cornerOrientation) {
      expect(keyOf("oll", a.moves)).toBe(keyOf("oll", caseById(a.oll)!.algs[0]!.moves));
    }
  });

  it("corner permutation: two cases (side swap, diagonal swap), with the top kept turned right", () => {
    const cpKey = (c: CubieState) => {
      const out: string[] = [];
      for (let b = 0; b < 4; b++) {
        for (let a = 0; a < 4; a++) {
          const t = multiply(multiply(cubie(uTurn(b)), c), cubie(uTurn(a)));
          out.push([0, 1, 2, 3].map((i) => t.cp[i]).join(""));
        }
      }
      return out.sort()[0]!;
    };
    const keys = TWO_LOOK.cornerPermutation.map((a) => {
      const c = cubie(caseOf(a.moves));
      expect(firstTwoLayersSolved(c)).toBe(true);
      expect(ollKey(c)).toBe(SOLVED_OLL);
      return cpKey(c);
    });
    expect(new Set(keys).size).toBe(2);
    expect(keys).not.toContain("0123");
  });

  it("edge permutation: the four PLL cases with the corners already placed", () => {
    const edgesOnly = new Set(
      PLL.filter((e) => {
        const c = cubie(caseOf(e.algs[0]!.moves));
        return [0, 1, 2, 3].some((u) => {
          const t = multiply(c, cubie(uTurn(u)));
          return [0, 1, 2, 3].every((i) => t.cp[i] === i);
        });
      }).map((e) => e.id),
    );
    expect(edgesOnly.size).toBe(4);
    expect(new Set(TWO_LOOK.edgePermutation.map((a) => a.pll))).toEqual(edgesOnly);
    for (const a of TWO_LOOK.edgePermutation) {
      expect(keyOf("pll", a.moves)).toBe(keyOf("pll", caseById(a.pll)!.algs[0]!.moves));
    }
  });
});

describe("beginner algorithms do what the lesson says", () => {
  const alg = (id: string) => BEGINNER.find((a) => a.id === id)!.moves;
  const of = (moves: string) => cubie(applyMoves(solvedState(), parseAlg(moves)));
  const power = (c: CubieState, n: number) => {
    let out = cubie(solvedState());
    for (let i = 0; i < n; i++) out = multiply(out, c);
    return out;
  };
  const DFR = 4;
  const UFR = 0;

  it("every algorithm has a source", () => {
    for (const a of BEGINNER) expect(a.source).toMatch(/^https:\/\//);
  });

  it("corner: repeating it solves a white corner held above its spot, in any twist, and keeps the rest of the first layer", () => {
    const t = of(alg("beginner.corner"));
    for (let n = 1; n <= 6; n++) {
      const p = power(t, n);
      // The other first-layer pieces never move.
      for (const i of [5, 6, 7]) expect([p.cp[i], p.co[i]]).toEqual([i, 0]);
      for (const i of [5, 6, 7]) expect([p.ep[i], p.eo[i]]).toEqual([i, 0]);
      expect([p.ep[4], p.eo[4]]).toEqual([4, 0]);
    }
    // For each twist the corner can sit in at the top front right, some number of repeats solves it.
    for (const twist of [0, 1, 2]) {
      const n = [1, 2, 3, 4, 5].find((k) => {
        const p = power(t, k);
        return p.cp[DFR] === UFR && (twist + p.co[DFR]!) % 3 === 0;
      });
      expect(n, `twist ${twist}`).toBeDefined();
    }
    expect(power(t, 6)).toEqual(cubie(solvedState()));
  });

  it("pull-out: brings the front-right corner and edge into the top layer and keeps every other bottom and middle piece", () => {
    const c = of(alg("beginner.pull-out"));
    for (const i of [5, 6, 7]) expect([c.cp[i], c.co[i]]).toEqual([i, 0]);
    for (const i of [4, 5, 6, 7, 9, 10, 11]) expect([c.ep[i], c.eo[i]]).toEqual([i, 0]);
    expect(c.cp.indexOf(DFR)).toBeLessThan(4);
    expect(c.ep.indexOf(8)).toBeLessThan(4);
  });

  it("middle edges: each puts a top edge into its middle spot and keeps the first layer and the other middle spots", () => {
    for (const [id, slot] of [
      ["beginner.edge-right", 8],
      ["beginner.edge-left", 9],
    ] as const) {
      const c = cubie(caseOf(alg(id)));
      for (let i = 4; i < 8; i++) expect([c.cp[i], c.co[i]]).toEqual([i, 0]);
      for (let i = 4; i < 12; i++) if (i !== slot) expect([c.ep[i], c.eo[i]]).toEqual([i, 0]);
      expect(c.ep.indexOf(slot)).toBeLessThan(4);
    }
  });

  it("yellow cross: keeps the first two layers; line to cross, L to line, dot to L", () => {
    const cross = alg("beginner.yellow-cross");
    const eoKind = (c: CubieState) => {
      const flipped = [0, 1, 2, 3].filter((i) => c.eo[i] === 1);
      if (flipped.length === 0) return "cross";
      if (flipped.length === 4) return "dot";
      return Math.abs(flipped[0]! - flipped[1]!) === 2 ? "line" : "L";
    };
    expect(firstTwoLayersSolved(of(cross))).toBe(true);
    // The shapes, made by the 2-look OLL algorithms from another source.
    const shapes = Object.fromEntries(
      TWO_LOOK.edgeOrientation.map((a) => [a.id, caseOf(a.moves)]),
    ) as Record<string, CubeState>;
    const after = (state: CubeState) =>
      [0, 1, 2, 3].map((u) => eoKind(cubie(applyMoves(compose(state, uTurn(u)), parseAlg(cross)))));
    expect(after(shapes["eo.line"]!)).toContain("cross");
    expect(after(shapes["eo.l"]!)).toContain("line");
    expect(after(shapes["eo.dot"]!)).toContain("L");
  });

  it("yellow edges: swaps the front and left top edges, keeps them turned right and the first two layers", () => {
    const c = of(alg("beginner.yellow-edges"));
    expect(firstTwoLayersSolved(c)).toBe(true);
    expect(c.eo.slice(0, 4)).toEqual([0, 0, 0, 0]);
    // UR UF UL UB: front and left swap places, right and back stay.
    expect(c.ep.slice(0, 4)).toEqual([0, 2, 1, 3]);
  });

  it("yellow corners: keeps the front-right corner's place, cycles the other three, keeps the edges and layers", () => {
    const c = of(alg("beginner.yellow-corners"));
    expect(firstTwoLayersSolved(c)).toBe(true);
    expect(c.ep.slice(0, 4)).toEqual([0, 1, 2, 3]);
    expect(c.eo.slice(0, 4)).toEqual([0, 0, 0, 0]);
    expect(c.cp[UFR]).toBe(UFR);
    const others = [1, 2, 3];
    expect(others.every((i) => c.cp[i] !== i)).toBe(true);
    expect(power(c, 3).cp.slice(0, 4)).toEqual([0, 1, 2, 3]);
  });

  it("orient corner: done twice or four times, only twists the front-right top corner among the top pieces", () => {
    const c = of(alg("beginner.orient-corner"));
    const twists = new Set<number>();
    for (const n of [2, 4]) {
      const p = power(c, n);
      for (let i = 1; i < 4; i++) expect([p.cp[i], p.co[i]]).toEqual([i, 0]);
      for (let i = 0; i < 4; i++) expect([p.ep[i], p.eo[i]]).toEqual([i, 0]);
      expect(p.cp[UFR]).toBe(UFR);
      twists.add(p.co[UFR]!);
    }
    // Both ways a corner can be twisted wrong get fixed.
    expect(twists).toEqual(new Set([1, 2]));
    expect(power(c, 6)).toEqual(cubie(solvedState()));
  });
});

// ---- CMLL (Roux step 3): the top corners, with both side blocks kept ----

describe("CMLL data", () => {
  const CMLL_GROUPS: Record<string, string> = {
    Solved: "PLL",
    H: "H",
    Pi: "Pi",
    U: "U",
    T: "T",
    Sune: "Sune",
    "Anti Sune": "Antisune",
    L: "L",
  };
  const J_PERM_GROUP = (name: string) =>
    ({ AS: "Antisune", S: "Sune", P: "Pi", L: "L", U: "U", T: "T", H: "H" })[
      name.replace(/\d+$/, "")
    ] ?? "PLL";
  const setupKey = (setup: string) => cmllKey(cubie(applyMoves(solvedState(), parseAlg(setup))));

  // The corner stickers in a source picture: the top's four corners and each side's top corners.
  const CORNER_SPOTS = { us: [0, 2, 6, 8], ur: [9, 11], uf: [18, 20], ul: [36, 38], ub: [45, 47] };
  const CORNER_INDEX = { us: [0, 2, 6, 8], ur: [0, 2], uf: [0, 2], ul: [0, 2], ub: [0, 2] };
  function cmllPictureMatches(entry: CmllEntry, state: CubeState): boolean {
    const pic = entry.picture!;
    // Each side's color letter, from its left column (the middle column is the free M slice).
    const faceOf = new Map<string, Face>([["y", "U"]]);
    for (const [k, f] of Object.entries(SIDE_FACE)) faceOf.set(pic[k as keyof typeof pic][3]!, f);
    const wanted: [number, Face][] = [];
    for (const [k, spots] of Object.entries(CORNER_SPOTS)) {
      const at = CORNER_INDEX[k as keyof typeof CORNER_INDEX];
      spots.forEach((pos, i) =>
        wanted.push([pos, faceOf.get(pic[k as keyof typeof pic][at[i]!]!)!]),
      );
    }
    for (let before = 0; before < 4; before++) {
      for (let after = 0; after < 4; after++) {
        const seen = facelets(compose(uTurn(before), compose(state, uTurn(after))));
        if (wanted.every(([pos, want]) => seen[pos] === want)) return true;
      }
    }
    return false;
  }
  const caseState = (alg: string) => applyMoves(solvedState(), invertMoves(parseAlg(alg)));

  it("has one entry for every case that exists (counted, not trusted), and no two alike", () => {
    const all = new Set<string>();
    const corners = [0, 1, 2, 3];
    const perms = (items: number[]): number[][] =>
      items.length <= 1
        ? [items]
        : items.flatMap((x, i) => perms(items.filter((_, j) => j !== i)).map((p) => [x, ...p]));
    for (const p of perms(corners)) {
      for (let twists = 0; twists < 27; twists++) {
        const co = [twists % 3, Math.floor(twists / 3) % 3, Math.floor(twists / 9) % 3];
        const last = (6 - co[0]! - co[1]! - co[2]!) % 3;
        const c = cubie(solvedState());
        p.forEach((v, i) => (c.cp[i] = v));
        [...co, last].forEach((v, i) => (c.co[i] = v));
        all.add(cmllKey(c));
      }
    }
    all.delete(SOLVED_CMLL);
    expect(all.size).toBe(42);
    const keys = CMLL.map((e) => setupKey(e.setup));
    expect(new Set(keys)).toEqual(all);
  });

  for (const entry of CMLL) {
    it(`${entry.id}: every algorithm keeps both blocks and solves the source's own case`, () => {
      const want = setupKey(entry.setup);
      expect(entry.algs.filter((a) => a.default)).toHaveLength(1);
      for (const alg of entry.algs) {
        expect(alg.source).toMatch(/^https:\/\//);
        expect(isCmllAlg(alg.moves), alg.moves).toBe(true);
        expect(cmllKey(cmllCaseOf(alg.moves)), alg.moves).toBe(want);
      }
      expect(cmllPictureMatches(entry, caseState(entry.algs[0]!.moves))).toBe(true);
      // A second source, J Perm's 2x2 CLL list, has this case in the same family.
      expect(entry.secondSource.source).toMatch(/^https:\/\//);
      expect(cmllKey(cmllCaseOf(entry.secondSource.moves))).toBe(want);
      expect(J_PERM_GROUP(entry.secondSource.name)).toBe(CMLL_GROUPS[entry.group]);
    });
  }

  it("each picture matches its own case and no other, and each second-source case is used once", () => {
    const states = CMLL.map((e) => caseState(e.algs[0]!.moves));
    for (const entry of CMLL) {
      expect(
        states.filter((st) => cmllPictureMatches(entry, st)),
        entry.id,
      ).toHaveLength(1);
    }
    expect(new Set(CMLL.map((e) => e.secondSource.name)).size).toBe(CMLL.length);
  });

  it("catches nearly every algorithm with one move turned the other way", () => {
    // Edges and the middle slice are free in CMLL, so now and then a changed move happens
    // to make another real CMLL algorithm. The check must still catch almost all of them.
    const change = (move: string) =>
      move.endsWith("2") ? move.slice(0, -1) : move.endsWith("'") ? move.slice(0, -1) : move + "'";
    let typos = 0;
    let caught = 0;
    for (const entry of CMLL) {
      const moves = entry.algs[0]!.moves.split(" ");
      moves.forEach((move, at) => {
        if (move.startsWith("U") && (at === 0 || at === moves.length - 1)) return;
        const typo = moves.map((m, i) => (i === at ? change(m) : m)).join(" ");
        typos++;
        if (!(isCmllAlg(typo) && cmllKey(cmllCaseOf(typo)) === setupKey(entry.setup))) caught++;
      });
    }
    expect(caught / typos).toBeGreaterThan(0.97);
  });
});
