/**
 * The most likely real cube, piece by piece.
 *
 * Instead of reading each sticker on its own, we ask: which real cube best
 * explains everything we saw? Each corner spot gets one of the 8 corner
 * pieces (turned one of 3 ways), and each edge spot one of the 12 edges
 * (flipped or not). The Hungarian algorithm finds the cheapest way to use
 * every piece once. Then we make the smallest fixes needed for the three
 * rules of a real cube: corner twists add up to a multiple of 3, edge flips
 * to a multiple of 2, and corner and edge swaps match.
 *
 * Because every piece is used once, each color ends up on exactly 9
 * stickers. A sticker we couldn't see (under a finger) costs the same for
 * every color, so the rules fill it in.
 */
import {
  CORNER_NAMES,
  CORNER_STICKERS,
  EDGE_NAMES,
  EDGE_STICKERS,
  FACES,
  permutationParity,
  type CubieState,
  type Face,
} from "@solvepath/cube-core";
import { assign } from "./hungarian";

/** cost[position][face index]: how badly the sticker at a position fits each face's color. */
export type StickerCosts = readonly (readonly number[])[];

interface Option {
  cost: number;
  twist: number;
}

/** Cost of putting `piece` (turned `twist`) in `spot`, for every twist. */
function pieceOptions(
  costs: StickerCosts,
  spots: readonly (readonly number[])[],
  names: readonly string[],
): Option[][][] {
  const faceIndex = (f: string) => FACES.indexOf(f as Face);
  return spots.map((positions) =>
    names.map((name) => {
      const n = positions.length;
      return Array.from({ length: n }, (_, twist) => {
        let cost = 0;
        for (let m = 0; m < n; m++) {
          // Spot place m shows piece face (m - twist) mod n (cubie.ts rule).
          cost += costs[positions[m]!]![faceIndex(name[(m - twist + n) % n]!)]!;
        }
        return { cost, twist };
      });
    }),
  );
}

interface Layer {
  perm: number[];
  twist: number[];
  options: Option[][][];
  mod: number;
}

const layerCost = (l: Layer) =>
  l.perm.reduce((sum, piece, spot) => sum + l.options[spot]![piece]![l.twist[spot]!]!.cost, 0);

function bestLayer(options: Option[][][], mod: number): Layer {
  const table = options.map((row) => row.map((twists) => Math.min(...twists.map((t) => t.cost))));
  const perm = assign(table);
  const twist = perm.map((piece, spot) => {
    const twists = options[spot]![piece]!;
    return twists.reduce((best, t) => (t.cost < twists[best]!.cost ? t.twist : best), 0);
  });
  return { perm, twist, options, mod };
}

/** Cheapest way to make the twists (or flips) add up right: change one piece's twist. */
function fixTwist(layer: Layer): Layer {
  const total = layer.twist.reduce((a, b) => a + b, 0) % layer.mod;
  if (total === 0) return layer;
  let best: { spot: number; twist: number; extra: number } | null = null;
  layer.perm.forEach((piece, spot) => {
    const current = layer.twist[spot]!;
    const twist = (current - total + layer.mod) % layer.mod;
    const extra =
      layer.options[spot]![piece]![twist]!.cost - layer.options[spot]![piece]![current]!.cost;
    if (!best || extra < best.extra) best = { spot, twist, extra };
  });
  const fix = best as unknown as { spot: number; twist: number };
  const twist = [...layer.twist];
  twist[fix.spot] = fix.twist;
  return { ...layer, twist };
}

/** Moves pieces between spots (spot cycle[0] gets the piece from cycle[1], and so on), then picks their best twists again. */
function cycled(layer: Layer, cycle: readonly number[]): Layer {
  const perm = [...layer.perm];
  cycle.forEach((spot, k) => (perm[spot] = layer.perm[cycle[(k + 1) % cycle.length]!]!));
  const twist = [...layer.twist];
  for (const spot of cycle) {
    const twists = layer.options[spot]![perm[spot]!]!;
    twist[spot] = twists.reduce((best, t) => (t.cost < twists[best]!.cost ? t.twist : best), 0);
  }
  return fixTwist({ ...layer, perm, twist });
}

/**
 * The Hungarian answer, plus every way to swap two pieces or cycle three,
 * each with its twists fixed. Several answers often tie, and only some of
 * them follow the cube's rules, so we keep the cheapest of each parity.
 */
function bestOfEachParity(layer: Layer): [Layer | null, Layer | null] {
  const n = layer.perm.length;
  const best: [Layer | null, Layer | null] = [null, null];
  const consider = (l: Layer) => {
    const p = permutationParity(l.perm);
    const current = best[p];
    if (!current || layerCost(l) < layerCost(current)) best[p] = l;
  };
  consider(fixTwist(layer));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      consider(cycled(layer, [i, j]));
      for (let k = j + 1; k < n; k++) {
        consider(cycled(layer, [i, j, k]));
        consider(cycled(layer, [i, k, j]));
      }
    }
  }
  return best;
}

export interface PieceFit {
  cubie: CubieState;
  cost: number;
}

/**
 * What a popped cube looks like to the camera: the best fit that ignores the cube's rules
 * breaks one of them, by far less cost than the best fit that keeps them.
 *
 * - `twisted-corner`: a corner turned in place.
 * - `flipped-edge`: an edge flipped in place.
 * - `swapped-pieces`: two pieces swapped.
 *
 * Which piece popped can't be told: popping breaks a rule for the whole cube (the
 * corner twists add up wrong), and every corner looks the same. But fixing any one
 * piece the right way makes the cube solvable again, so we pick one and say how:
 * a corner we can see the same way in both fits, near the first corner the camera saw.
 */
export interface Popped {
  kind: "twisted-corner" | "flipped-edge" | "swapped-pieces";
  /** The piece to fix (two for a swap), each as the faces of its stickers, in its spot's order. */
  pieces: Face[][];
  /** The squares those pieces are on (sticker positions), to point at them. */
  positions: number[];
  /**
   * A twist: turn the corner so its `from` sticker goes where its `to` sticker is now.
   * A swap: put each edge where the other was, the `from` sticker where `to` is now.
   * A flip needs no direction (null).
   */
  from: Face | null;
  to: Face | null;
  /** The cube as seen, with the fix done: a real, solvable cube. */
  fixed: CubieState;
}

/**
 * How much cheaper the rule-breaking fit must be to call the cube popped. A sticker that
 * clearly has the wrong color costs 16, and a twisted corner forced back costs two or three
 * of those. Two swapped pieces can cost only two (another pair that looks almost the same
 * gets swapped instead), a little under 32 with camera noise, so the margin sits well below
 * that. A good scan's best fits differ by under 10 (measured on the owner's photos).
 */
export const POPPED_MARGIN = 24;

/** The cheapest pieces, each in its best twist, with no rules at all (a popped cube allows this). */
export function bestFreeCube(costs: StickerCosts): PieceFit {
  const corners = bestLayer(pieceOptions(costs, CORNER_STICKERS, CORNER_NAMES), 3);
  const edges = bestLayer(pieceOptions(costs, EDGE_STICKERS, EDGE_NAMES), 2);
  return {
    cubie: {
      cp: corners.perm,
      co: corners.twist,
      ep: edges.perm,
      eo: edges.twist,
      centers: [0, 1, 2, 3, 4, 5],
    },
    cost: layerCost(corners) + layerCost(edges),
  };
}

/** The faces of a piece's stickers as they sit in a spot: place m shows face (m - twist). */
function shown(name: string, twist: number): Face[] {
  const n = name.length;
  return Array.from({ length: n }, (_, m) => name[(m - twist + n * 3) % n] as Face);
}

/** Spots where both fits have the same piece the same way, first spot first (else spot 0). */
function sameSpots(
  perm: readonly number[],
  twist: readonly number[],
  valid: PieceFit,
  corner: boolean,
) {
  const [vp, vt] = corner ? [valid.cubie.cp, valid.cubie.co] : [valid.cubie.ep, valid.cubie.eo];
  const spots = perm.map((_, i) => i).filter((i) => perm[i] === vp[i] && twist[i] === vt[i]);
  return spots.length > 0 ? spots : [0];
}

function copyCubie(c: CubieState): CubieState {
  return { cp: [...c.cp], co: [...c.co], ep: [...c.ep], eo: [...c.eo], centers: [...c.centers] };
}

/** Whether the cube looks popped (the rule-free fit is much cheaper than `valid` and breaks a rule), and a fix. */
export function poppedCube(costs: StickerCosts, valid: PieceFit): Popped | null {
  const free = bestFreeCube(costs);
  if (valid.cost - free.cost < POPPED_MARGIN) return null;
  const { cubie } = free;
  const fixed = copyCubie(cubie);
  const twistSum = cubie.co.reduce((a, b) => a + b, 0) % 3;
  if (twistSum !== 0) {
    const spot = sameSpots(cubie.cp, cubie.co, valid, true)[0]!;
    const name = CORNER_NAMES[cubie.cp[spot]!]!;
    const twist = cubie.co[spot]!;
    const now = shown(name, twist);
    fixed.co[spot] = (twist - twistSum + 3) % 3;
    // The sticker on the spot's first place moves to place (-twistSum).
    const place = (3 - twistSum) % 3;
    return {
      kind: "twisted-corner",
      pieces: [now],
      positions: [...CORNER_STICKERS[spot]!],
      from: now[0]!,
      to: now[place]!,
      fixed,
    };
  }
  if (cubie.eo.reduce((a, b) => a + b, 0) % 2 !== 0) {
    const spot = sameSpots(cubie.ep, cubie.eo, valid, false)[0]!;
    fixed.eo[spot] = 1 - cubie.eo[spot]!;
    return {
      kind: "flipped-edge",
      pieces: [shown(EDGE_NAMES[cubie.ep[spot]!]!, cubie.eo[spot]!)],
      positions: [...EDGE_STICKERS[spot]!],
      from: null,
      to: null,
      fixed,
    };
  }
  if (permutationParity(cubie.cp) !== permutationParity(cubie.ep)) {
    const spots = sameSpots(cubie.ep, cubie.eo, valid, false);
    const a = spots[0]!;
    const b = spots.find((i) => i !== a) ?? (a === 0 ? 1 : 0);
    // Each edge goes to the other's spot, the same way round: its first-place sticker
    // where the other's first-place sticker was.
    [fixed.ep[a], fixed.ep[b]] = [cubie.ep[b]!, cubie.ep[a]!];
    [fixed.eo[a], fixed.eo[b]] = [cubie.eo[b]!, cubie.eo[a]!];
    const pa = shown(EDGE_NAMES[cubie.ep[a]!]!, cubie.eo[a]!);
    const pb = shown(EDGE_NAMES[cubie.ep[b]!]!, cubie.eo[b]!);
    return {
      kind: "swapped-pieces",
      pieces: [pa, pb],
      positions: [...EDGE_STICKERS[a]!, ...EDGE_STICKERS[b]!],
      from: pa[0]!,
      to: pb[0]!,
      fixed,
    };
  }
  return null;
}

export function bestValidCube(costs: StickerCosts): PieceFit {
  const cornerChoices = bestOfEachParity(
    bestLayer(pieceOptions(costs, CORNER_STICKERS, CORNER_NAMES), 3),
  );
  const edgeChoices = bestOfEachParity(
    bestLayer(pieceOptions(costs, EDGE_STICKERS, EDGE_NAMES), 2),
  );
  // Corner and edge swaps must match: both even or both odd.
  let corners: Layer | null = null;
  let edges: Layer | null = null;
  for (const p of [0, 1] as const) {
    const c = cornerChoices[p];
    const e = edgeChoices[p];
    if (!c || !e) continue;
    if (!corners || !edges || layerCost(c) + layerCost(e) < layerCost(corners) + layerCost(edges)) {
      corners = c;
      edges = e;
    }
  }
  if (!corners || !edges) throw new Error("No real cube found (this should never happen).");
  return {
    cubie: {
      cp: corners.perm,
      co: corners.twist,
      ep: edges.perm,
      eo: edges.twist,
      centers: [0, 1, 2, 3, 4, 5],
    },
    cost: layerCost(corners) + layerCost(edges),
  };
}

/** A clearly wrong sticker's cost, for cubes typed in (every square is sure). */
const TYPED_WRONG = 16;

/**
 * For a cube typed in square by square (the net editor): if it's popped, the same fix
 * a scan would suggest. Each typed square is sure: its own color costs nothing, any
 * other a clearly-wrong 16.
 */
export function poppedFromFacelets(labels: readonly Face[]): Popped | null {
  const costs = labels.map((label) => FACES.map((f) => (f === label ? 0 : TYPED_WRONG)));
  return poppedCube(costs, bestValidCube(costs));
}
