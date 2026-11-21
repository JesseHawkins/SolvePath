/**
 * The algorithm data (PLAN.md 7.1), read from data/*.json. Every entry
 * comes from a published source (its URL is stored with it) and is proved
 * by verify.test.ts to do what its case says. Never add an algorithm
 * without its source; never edit one by hand without rerunning the tests.
 */
import beginnerData from "../data/beginner.json";
import cmllData from "../data/cmll.json";
import f2lData from "../data/f2l.json";
import ollData from "../data/oll.json";
import patternData from "../data/patterns.json";
import pllData from "../data/pll.json";
import twoLookData from "../data/twolook.json";
import { mosaicById } from "./mosaics";

export interface AlgVariant {
  moves: string;
  /** Where it was published. */
  source: string;
  /** A second place that publishes the same moves. */
  alsoIn?: string;
  default?: boolean;
}

export interface CaseEntry {
  /** Like "oll.27", "pll.t", "f2l.1". */
  id: string;
  set: "oll" | "pll" | "f2l" | "cmll";
  /** The usual name or number ("27", "T", "1"). */
  name: string;
  /** The source's group, like "OCLL" or "Adjacent Corner Swap". */
  group: string;
  /** The source's own way to set the case up from solved (an independent check). */
  setup: string;
  /** The source's picture of the case (top face and the top row of each side), or null. */
  picture: { us: string; ub: string; uf: string; ul: string; ur: string } | null;
  algs: AlgVariant[];
}

export const OLL: readonly CaseEntry[] = ollData as CaseEntry[];
export const PLL: readonly CaseEntry[] = pllData as CaseEntry[];
export const F2L: readonly CaseEntry[] = f2lData as CaseEntry[];

/** A CMLL case (Roux step 3). The second source is J Perm's 2x2 CLL list: same corners. */
export interface CmllEntry extends CaseEntry {
  set: "cmll";
  /** The same case in a second source, under its own name, with its algorithm. */
  secondSource: { name: string; moves: string; source: string };
}

export const CMLL: readonly CmllEntry[] = cmllData as CmllEntry[];

export function cmllById(id: string): CmllEntry | undefined {
  return CMLL.find((e) => e.id === id);
}

export interface SimpleAlg {
  id: string;
  name?: string;
  moves: string;
  source: string;
  use?: string;
}

export const TWO_LOOK = twoLookData as {
  edgeOrientation: SimpleAlg[];
  cornerOrientation: (SimpleAlg & { oll: string })[];
  cornerPermutation: SimpleAlg[];
  edgePermutation: (SimpleAlg & { pll: string })[];
};

export const BEGINNER: readonly SimpleAlg[] = (beginnerData as { algs: SimpleAlg[] }).algs;

/** The default algorithm of a case. */
export function defaultAlg(entry: { algs: readonly AlgVariant[] }): string {
  return (entry.algs.find((a) => a.default) ?? entry.algs[0]!).moves;
}

const BY_ID = new Map<string, CaseEntry>([...OLL, ...PLL, ...F2L, ...CMLL].map((e) => [e.id, e]));
export function caseById(id: string): CaseEntry | undefined {
  return BY_ID.get(id);
}

/** A beginner algorithm by id (throws if there's no such id: a bug). */
export function beginnerAlg(id: string): string {
  const alg = BEGINNER.find((a) => a.id === id);
  if (!alg) throw new Error(`No beginner algorithm "${id}"`);
  return alg.moves;
}

export interface PatternEntry {
  /** Like "pattern.superflip". The name shown to people is in the app's text file. */
  id: string;
  /** Moves from solved that make the pattern. */
  moves: string;
  source: string;
  /** The source's picture, and its top, right, and front faces as read from it. */
  picture: string;
  pictureNet: string;
  /** A second source and its moves (which may differ but make the same pattern). */
  alsoIn?: { source: string; moves: string };
}

export const PATTERNS: readonly PatternEntry[] = (patternData as { patterns: PatternEntry[] })
  .patterns;

export function patternById(id: string): PatternEntry | undefined {
  return PATTERNS.find((p) => p.id === id);
}

/** Something to make on a solved cube: a pattern, or one cube of a mosaic ("mosaic.heart.2"). */
export function goalById(id: string): { id: string; moves: string } | undefined {
  const cube = /^(mosaic\.[a-z0-9-]+)\.(\d+)$/.exec(id);
  if (cube) {
    const tile = mosaicById(cube[1]!)?.tiles[Number(cube[2]) - 1];
    return tile ? { id, moves: tile.moves } : undefined;
  }
  const pattern = patternById(id);
  return pattern ? { id: pattern.id, moves: pattern.moves } : undefined;
}
