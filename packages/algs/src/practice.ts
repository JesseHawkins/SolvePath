/**
 * Practice positions (PLAN.md 7.4): cubes to set up and solve, each made from a solved
 * cube by moves (Rule 3). A case's position is its source's own setup; a scramble is
 * made fresh each time, short and with no turns that cancel.
 */
import { formatAlg, FACES, type Move } from "@solvepath/cube-core";
import practiceData from "../data/practice.json" with { type: "json" };
import { caseById, patternById } from "./data";

export type PracticeLevel = "easy" | "medium" | "hard";

export type PracticeEntry = { id: string; level: PracticeLevel } & (
  | { kind: "scramble"; length: number }
  | { kind: "case"; case: string }
  | { kind: "pattern"; pattern: string }
);

export const PRACTICE: readonly PracticeEntry[] = (practiceData as { positions: PracticeEntry[] })
  .positions;

export function practiceById(id: string): PracticeEntry | undefined {
  return PRACTICE.find((p) => p.id === id);
}

const AXIS: Record<string, number> = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };

/**
 * A random scramble of exactly `length` face turns with nothing that cancels: never the
 * same face twice in a row, and never a third turn on one axis (like R L R).
 */
export function easyScramble(length: number, random: () => number = Math.random): Move[] {
  const moves: Move[] = [];
  while (moves.length < length) {
    const family = FACES[Math.floor(random() * FACES.length)]!;
    const amount = (1 + Math.floor(random() * 3)) as 1 | 2 | 3;
    const last = moves.at(-1);
    const before = moves.at(-2);
    if (last && last.family === family) continue;
    if (
      last &&
      before &&
      AXIS[last.family] === AXIS[family] &&
      AXIS[before.family] === AXIS[family]
    ) {
      continue;
    }
    moves.push({ family, amount });
  }
  return moves;
}

/** The moves that make a practice position from a solved cube (a scramble: a new one). */
export function practiceSetup(entry: PracticeEntry, random: () => number = Math.random): string {
  if (entry.kind === "scramble") return formatAlg(easyScramble(entry.length, random));
  if (entry.kind === "case") {
    const found = caseById(entry.case);
    if (!found) throw new Error(`No case "${entry.case}"`);
    return found.setup;
  }
  const pattern = patternById(entry.pattern);
  if (!pattern) throw new Error(`No pattern "${entry.pattern}"`);
  return pattern.moves;
}
