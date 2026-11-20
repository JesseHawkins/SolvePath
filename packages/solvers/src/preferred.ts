/**
 * "My algorithms": the player's picks (case id to moves). A pick is used only if it is one
 * of the case's own checked algorithms; anything else is ignored. Solvers that keep lookup
 * tables rebuild them when `picksVersion()` changes.
 */
import { defaultAlg, type AlgVariant } from "@solvepath/algs";

let preferred: Readonly<Record<string, string>> = {};
let version = 0;

/** Uses these algorithms instead of the defaults, for cases that have them. */
export function setPreferredAlgs(picks: Readonly<Record<string, string>>): void {
  preferred = { ...picks };
  version++;
}

export const picksVersion = () => version;

export function preferredAlg(entry: { id: string; algs: readonly AlgVariant[] }): string {
  const pick = preferred[entry.id];
  return pick !== undefined && entry.algs.some((a) => a.moves === pick) ? pick : defaultAlg(entry);
}
