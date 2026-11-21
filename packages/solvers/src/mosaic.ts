/**
 * Pictures made of several cubes side by side (mosaics). Each cube shows one 3 by 3 part of
 * the picture on one face. This finds, for one part, a short list of moves from solved that
 * puts that part on a face, and how to hold the cube to show it.
 *
 * It's a block search (blocks.ts): the 8 pieces around the face's center each have to reach
 * a spot, turned so the right color faces out. Which pieces go where is up to us (any red
 * edge can show red), so a few choices are searched side by side, one length at a time,
 * and the first answer is the shortest among them. Everything starts from solved and uses
 * real moves; the colors a piece shows in a spot are read off a cube turned there.
 */
import {
  applyMoves,
  CORNER_STICKERS,
  cubieFromStickers,
  EDGE_STICKERS,
  FACES,
  ORIENTATIONS,
  solvedCubie,
  solvedState,
  type CubeState,
  type Face,
  type Move,
} from "@solvepath/cube-core";
import { BlockSearch, codesOf, corner, edge, MoveSet, movesOf, type Piece } from "./blocks";

export interface MosaicTile {
  /** The face to show (its center is the middle of the part). */
  front: Face;
  /** The face on top while showing it. */
  top: Face;
  /** Moves from solved, held the usual way (they never turn the whole cube). */
  moves: Move[];
}

const SET = new MoveSet(movesOf(["U", "R", "F", "D", "L", "B"]));

/**
 * For every piece and every code (spot and turn), a cube that has it there, reached from
 * solved by real moves (a breadth-first search on that one piece).
 */
const REACHED: Record<Piece["kind"], CubeState[][]> = (() => {
  const out: Record<Piece["kind"], CubeState[][]> = { corner: [], edge: [] };
  for (const kind of ["corner", "edge"] as const) {
    for (let id = 0; id < (kind === "corner" ? 8 : 12); id++) {
      const piece = kind === "corner" ? corner(id) : edge(id);
      const byCode: CubeState[] = [];
      const start = solvedState();
      let frontier: CubeState[] = [start];
      byCode[codesOf(solvedCubie(), [piece])[0]!] = start;
      while (frontier.length > 0) {
        const next: CubeState[] = [];
        for (const state of frontier) {
          for (const move of SET.moves) {
            const moved = applyMoves(state, [move]);
            const code = codesOf(cubieFromStickers(moved), [piece])[0]!;
            if (byCode[code] === undefined) {
              byCode[code] = moved;
              next.push(moved);
            }
          }
        }
        frontier = next;
      }
      out[kind].push(byCode);
    }
  }
  return out;
})();

const colorOf = (sticker: number): Face => FACES[Math.floor(sticker / 9)]!;

interface Need {
  kind: Piece["kind"];
  /** The spot (Kociemba numbering) and the sticker position that must show `color`. */
  spot: number;
  position: number;
  color: Face;
}

/** What each of the 8 stickers around the center asks for, holding front and top. */
function needsFor(tile: string, front: Face, top: Face): Need[] {
  const o = ORIENTATIONS.find((x) => x.front === front && x.up === top)!;
  // Where each sticker seen on the front was before turning the cube (stickers are numbered
  // by where they start, so a turned solved cube says where each one came from).
  const from = applyMoves(solvedState(), o.rotation);
  const needs: Need[] = [];
  for (let k = 0; k < 9; k++) {
    if (k === 4) continue;
    const position = from[18 + k]!;
    const color = tile[k] as Face;
    const c = CORNER_STICKERS.findIndex((s) => s.includes(position));
    if (c >= 0) needs.push({ kind: "corner", spot: c, position, color });
    else
      needs.push({
        kind: "edge",
        spot: EDGE_STICKERS.findIndex((s) => s.includes(position)),
        position,
        color,
      });
  }
  return needs;
}

interface Choice {
  pieces: Piece[];
  goals: number[];
}

/** Every way to pick different pieces (with their turns) that meet the needs. */
function choices(needs: readonly Need[]): Choice[] {
  const out: Choice[] = [];
  const used = { corner: new Set<number>(), edge: new Set<number>() };
  const pieces: Piece[] = [];
  const goals: number[] = [];
  const walk = (i: number) => {
    if (i === needs.length) {
      out.push({ pieces: [...pieces], goals: [...goals] });
      return;
    }
    const need = needs[i]!;
    const turns = need.kind === "corner" ? 3 : 2;
    const count = need.kind === "corner" ? 8 : 12;
    for (let id = 0; id < count; id++) {
      if (used[need.kind].has(id)) continue;
      for (let t = 0; t < turns; t++) {
        const code = need.spot * turns + t;
        const state = REACHED[need.kind][id]![code]!;
        if (colorOf(state[need.position]!) !== need.color) continue;
        used[need.kind].add(id);
        pieces.push(need.kind === "corner" ? corner(id) : edge(id));
        goals.push(code);
        walk(i + 1);
        pieces.pop();
        goals.pop();
        used[need.kind].delete(id);
      }
    }
  };
  walk(0);
  return out;
}

/** How many of a choice's pieces are already where it wants them on a solved cube. */
function atGoal(pick: Choice): number {
  const now = codesOf(solvedCubie(), pick.pieces);
  return now.filter((code, i) => code === pick.goals[i]).length;
}

/** A small seeded shuffle, so the same picture always gets the same moves. */
function shuffled<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  let s = seed >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export interface MosaicOptions {
  /** How many piece choices to try for each way of holding the cube. */
  tries?: number;
  maxDepth?: number;
  seed?: number;
}

/**
 * Short moves from solved that show `tile` (9 face letters, top row first, as seen) on the
 * face whose center is the tile's middle letter.
 */
export function mosaicTile(tile: string, options: MosaicOptions = {}): MosaicTile {
  if (!/^[URFDLB]{9}$/.test(tile)) throw new Error(`Not a tile: "${tile}"`);
  const front = tile[4] as Face;
  const tries = options.tries ?? 6;
  const searches: { top: Face; search: BlockSearch; low: number }[] = [];
  const start = solvedCubie();
  for (const o of ORIENTATIONS.filter((x) => x.front === front)) {
    // Choices with more pieces already in place come first (a solid face needs no moves).
    const picks = shuffled(choices(needsFor(tile, front, o.up)), options.seed ?? 1)
      .map((pick) => ({ pick, home: atGoal(pick) }))
      .sort((a, b) => b.home - a.home)
      .slice(0, tries)
      .map((x) => x.pick);
    for (const pick of picks) {
      // One table for the corners and one for the edges: each is exact for its four pieces.
      const groups = (["corner", "edge"] as const).map((kind) =>
        pick.pieces.flatMap((p, i) => (p.kind === kind ? [i] : [])),
      );
      const search = new BlockSearch(SET, pick.pieces, groups, pick.goals);
      searches.push({ top: o.up, search, low: search.estimate(search.codes(start)) });
    }
  }
  if (searches.length === 0) throw new Error(`No pieces can make "${tile}"`);
  const maxDepth = options.maxDepth ?? 20;
  for (let bound = Math.min(...searches.map((s) => s.low)); bound <= maxDepth; bound++) {
    for (const s of searches) {
      if (s.low > bound) continue;
      const moves = s.search.searchAt(start, bound);
      if (moves) return { front, top: s.top, moves };
    }
  }
  throw new Error(`No moves found for "${tile}" within ${maxDepth}`);
}
