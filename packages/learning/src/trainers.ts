/**
 * The case sets the trainers practice (spec 5.7): 2-look OCLL and EPLL, full PLL, full OLL,
 * and Roux's CMLL.
 */
import { CMLL, OLL, PLL, TWO_LOOK } from "@solvepath/algs";
import type { TrainerSetId } from "./courses";
import { pick, shuffle } from "./random";

export const TRAINER_SETS: Record<TrainerSetId, readonly string[]> = {
  ocll: TWO_LOOK.cornerOrientation.map((c) => c.oll),
  epll: TWO_LOOK.edgePermutation.map((c) => c.pll),
  pll: PLL.map((c) => c.id),
  oll: OLL.map((c) => c.id),
  cmll: CMLL.map((c) => c.id),
};

export const TRAINER_SET_IDS = Object.keys(TRAINER_SETS) as TrainerSetId[];

/** Target times (ms) for "fast enough" in the execution trainer (PLAN.md 8.2). */
export const TARGET_MS: Record<TrainerSetId, number> = {
  ocll: 8000,
  epll: 8000,
  pll: 10_000,
  oll: 10_000,
  cmll: 10_000,
};

/** Four names to pick from for the recognition trainer: the answer and three others. */
export function nameChoices(set: TrainerSetId, answer: string, random: () => number): string[] {
  const others = shuffle(
    TRAINER_SETS[set].filter((id) => id !== answer),
    random,
  ).slice(0, 3);
  return shuffle([answer, ...others], random);
}

export function randomCase(set: TrainerSetId, random: () => number): string {
  return pick(TRAINER_SETS[set], random);
}
