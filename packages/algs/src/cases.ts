/**
 * Telling cases apart (PLAN.md 7.2). Everything works on the cube as seen
 * (asSeen), with the last layer on top (U) and the first two layers
 * underneath, the way algorithms are written.
 *
 * A case's "key" ignores the turns a solver adds for free: a turn of the
 * top layer before the algorithm (and for PLL, after it too). Keys are
 * worked out from corner and edge positions and twists, so the full list
 * of possible cases can be counted without trusting any algorithm.
 */
import {
  applyMoves,
  asSeen,
  cubieFromStickers,
  invertMoves,
  parseAlg,
  solvedState,
  type CubeState,
  type CubieState,
  type Move,
} from "@solvepath/cube-core";

/** Corner spots URF UFL ULB UBR are 0-3; edge spots UR UF UL UB are 0-3 (Kociemba order). */
const TOP = [0, 1, 2, 3] as const;
/** The corner and edge of the front-right pair: DFR (corner 4) and FR (edge 8). */
const PAIR_CORNER = 4;
const PAIR_EDGE = 8;

/** "Do a, then b", for corners and edges. */
export function multiply(a: CubieState, b: CubieState): CubieState {
  return {
    cp: b.cp.map((p) => a.cp[p]!),
    co: b.cp.map((p, i) => (a.co[p]! + b.co[i]!) % 3),
    ep: b.ep.map((p) => a.ep[p]!),
    eo: b.ep.map((p, i) => (a.eo[p]! + b.eo[i]!) % 2),
    centers: b.centers.map((c) => a.centers[c]!),
  };
}

const cubieOfMoves = (moves: readonly Move[]) =>
  cubieFromStickers(applyMoves(solvedState(), moves));
const U_TURNS = [0, 1, 2, 3].map((n) =>
  cubieOfMoves(n === 0 ? [] : [{ family: "U", amount: n as 1 | 2 | 3 }]),
);

/** The cube an algorithm solves, as seen: the inverse of the algorithm, done to a solved cube. */
export function caseOf(alg: string): CubeState {
  return asSeen(applyMoves(solvedState(), invertMoves(parseAlg(alg))));
}

/** The cube a setup sequence makes, as seen. */
export function setupState(setup: string): CubeState {
  return asSeen(applyMoves(solvedState(), parseAlg(setup)));
}

/** True if every corner and edge outside the top layer is home and turned right. */
export function firstTwoLayersSolved(c: CubieState): boolean {
  for (let i = 4; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 4; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}

/** True if the first two layers are solved except the front-right pair. */
export function othersSolved(c: CubieState): boolean {
  for (let i = 5; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 4; i < 12; i++) {
    if (i === PAIR_EDGE) continue;
    if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  }
  return true;
}

const orientationKey = (c: CubieState) =>
  TOP.map((i) => c.co[i]).join("") + TOP.map((i) => c.eo[i]).join("");
const permutationKey = (c: CubieState) =>
  TOP.map((i) => c.cp[i]).join("") + TOP.map((i) => c.ep[i]).join("");
const pairKey = (c: CubieState) => {
  const corner = c.cp.indexOf(PAIR_CORNER);
  const edge = c.ep.indexOf(PAIR_EDGE);
  return `${corner}${c.co[corner]}${edge}${c.eo[edge]}`;
};

const smallest = (keys: string[]) => [...keys].sort()[0]!;

/** OLL key: how the top layer's pieces are turned, ignoring a top turn first. */
export function ollKey(c: CubieState): string {
  return smallest(U_TURNS.map((u) => orientationKey(multiply(c, u))));
}

/** PLL key: where the top layer's pieces are, ignoring top turns before and after. */
export function pllKey(c: CubieState): string {
  return smallest(
    U_TURNS.flatMap((before) =>
      U_TURNS.map((after) => permutationKey(multiply(multiply(after, c), before))),
    ),
  );
}

/** F2L key: where the front-right corner and edge are and how they're turned, ignoring a top turn first. */
export function f2lKey(c: CubieState): string {
  return smallest(U_TURNS.map((u) => pairKey(multiply(c, u))));
}

export const SOLVED_OLL = ollKey(cubieFromStickers(solvedState()));
export const SOLVED_PLL = pllKey(cubieFromStickers(solvedState()));
export const SOLVED_F2L = f2lKey(cubieFromStickers(solvedState()));

// ---- Counting every possible case, without any algorithm ----

function* product<T>(choices: readonly T[], n: number): Generator<T[]> {
  if (n === 0) {
    yield [];
    return;
  }
  for (const rest of product(choices, n - 1)) for (const c of choices) yield [...rest, c];
}
function* permutations(items: readonly number[]): Generator<number[]> {
  if (items.length <= 1) {
    yield [...items];
    return;
  }
  for (let i = 0; i < items.length; i++) {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const p of permutations(rest)) yield [items[i]!, ...p];
  }
}
const parity = (p: readonly number[]) => {
  let n = 0;
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[i]! > p[j]!) n++;
  return n % 2;
};
const base = (): CubieState => cubieFromStickers(solvedState());

/** Every top-layer orientation a real cube can have (twists add up to 0 mod 3, flips even), by key. */
export function allOllKeys(): Set<string> {
  const keys = new Set<string>();
  for (const co of product([0, 1, 2], 4)) {
    if (co.reduce((a, b) => a + b, 0) % 3 !== 0) continue;
    for (const eo of product([0, 1], 4)) {
      if (eo.reduce((a, b) => a + b, 0) % 2 !== 0) continue;
      const c = base();
      TOP.forEach((i) => ((c.co[i] = co[i]!), (c.eo[i] = eo[i]!)));
      keys.add(ollKey(c));
    }
  }
  return keys;
}

/** Every top-layer arrangement a real cube can have (corner and edge swaps match), by key. */
export function allPllKeys(): Set<string> {
  const keys = new Set<string>();
  for (const cp of permutations([0, 1, 2, 3])) {
    for (const ep of permutations([0, 1, 2, 3])) {
      if (parity(cp) !== parity(ep)) continue;
      const c = base();
      TOP.forEach((i) => ((c.cp[i] = cp[i]!), (c.ep[i] = ep[i]!)));
      keys.add(pllKey(c));
    }
  }
  return keys;
}

/** Every place the front-right pair can be (in the top layer or its own slot), by key. */
export function allF2lKeys(): Set<string> {
  const keys = new Set<string>();
  const cornerSpots = [0, 1, 2, 3, PAIR_CORNER];
  const edgeSpots = [0, 1, 2, 3, PAIR_EDGE];
  for (const cs of cornerSpots) {
    for (const twist of [0, 1, 2]) {
      for (const es of edgeSpots) {
        for (const flip of [0, 1]) {
          const c = base();
          // Swap the pair's pieces into the chosen spots (the rest of the top layer doesn't matter).
          const cpSwap = c.cp[cs]!;
          c.cp[cs] = PAIR_CORNER;
          c.cp[PAIR_CORNER] = cpSwap;
          c.co[cs] = twist;
          const epSwap = c.ep[es]!;
          c.ep[es] = PAIR_EDGE;
          c.ep[PAIR_EDGE] = epSwap;
          c.eo[es] = flip;
          keys.add(f2lKey(c));
        }
      }
    }
  }
  return keys;
}
