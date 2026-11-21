/**
 * Pictures made of 2 or 4 cubes side by side (data/mosaics.json). The designs are our own;
 * the moves for each cube are found by a search (packages/solvers/src/mosaic.ts) and
 * checked by mosaics.test.ts.
 */
import type { Face } from "@solvepath/cube-core";
import mosaicData from "../data/mosaics.json";

export interface MosaicCube {
  /** Show this face (hold it toward you)... */
  front: Face;
  /** ...with this face on top. */
  top: Face;
  /** Moves from solved, held the usual way. */
  moves: string;
}

export interface Mosaic {
  /** Like "mosaic.heart". The name shown to people is in the app's text file. */
  id: string;
  /** Cubes across. */
  columns: number;
  /** The whole picture in face letters, top row first (3 rows and 3 columns per cube). */
  picture: string[];
  /** One per cube, by rows from the top left. */
  tiles: MosaicCube[];
}

export const MOSAICS: readonly Mosaic[] = (mosaicData as { mosaics: Mosaic[] }).mosaics;

/** The most cubes a picture may need (the owner's limit for now). */
export const MOSAIC_MAX_CUBES = 4;

export function mosaicById(id: string): Mosaic | undefined {
  return MOSAICS.find((m) => m.id === id);
}

/** The 3 by 3 part of the picture that cube `index` (from 0) shows, top row first. */
export function mosaicPart(m: Mosaic, index: number): string {
  const row = Math.floor(index / m.columns);
  const column = index % m.columns;
  return [0, 1, 2].map((i) => m.picture[row * 3 + i]!.slice(column * 3, column * 3 + 3)).join("");
}

/** The goal id for one cube of a picture, like "mosaic.heart.2" (cubes count from 1). */
export const mosaicGoalId = (m: Mosaic, cube: number) => `${m.id}.${cube}`;
