/**
 * Spaced repetition with Leitner boxes (PLAN.md 8.2): each case sits in a box from 1 to 5.
 * Right and fast enough moves it up a box; wrong or slow sends it back to box 1. The
 * higher the box, the longer until it comes back: now, 1 day, 3 days, 7 days, 21 days.
 */
const DAY = 24 * 60 * 60 * 1000;
export const BOX_WAIT_MS = [0, DAY, 3 * DAY, 7 * DAY, 21 * DAY] as const;
export const TOP_BOX = 5;

export interface SrsCard {
  caseId: string;
  /** 1 to 5. */
  box: number;
  /** When it's ready to practice again (ms since 1970). */
  dueAt: number;
  updatedAt: number;
}

/** The card after one try. `fast` means under the target time (always true without one). */
export function review(
  card: SrsCard | undefined,
  caseId: string,
  result: { correct: boolean; fast: boolean },
  now: number,
): SrsCard {
  const box = result.correct && result.fast ? Math.min(TOP_BOX, (card?.box ?? 0) + 1) : 1;
  return { caseId, box, dueAt: now + BOX_WAIT_MS[box - 1]!, updatedAt: now };
}

/** A case counts as "known" from box 3 up (right and fast three times running). */
export const KNOWN_BOX = 3;

export function knownCount(
  caseIds: readonly string[],
  cards: ReadonlyMap<string, SrsCard>,
): number {
  return caseIds.filter((id) => (cards.get(id)?.box ?? 0) >= KNOWN_BOX).length;
}

export function dueCount(
  caseIds: readonly string[],
  cards: ReadonlyMap<string, SrsCard>,
  now: number,
): number {
  return caseIds.filter((id) => {
    const card = cards.get(id);
    return card !== undefined && card.dueAt <= now;
  }).length;
}

/**
 * The next case to practice: one that's due (lowest box first), else one never tried,
 * else the one due soonest. Never the case just shown, if there's another.
 */
export function nextCase(
  caseIds: readonly string[],
  cards: ReadonlyMap<string, SrsCard>,
  now: number,
  last: string | null,
  random: () => number = Math.random,
): string {
  const pool = caseIds.length > 1 ? caseIds.filter((id) => id !== last) : [...caseIds];
  const due = pool
    .map((id) => cards.get(id))
    .filter((c): c is SrsCard => c !== undefined && c.dueAt <= now)
    .sort((a, b) => a.box - b.box || a.dueAt - b.dueAt);
  if (due[0]) {
    // Pick at random among the lowest box, so the order isn't always the same.
    const lowest = due.filter((c) => c.box === due[0]!.box);
    return lowest[Math.floor(random() * lowest.length)]!.caseId;
  }
  const fresh = pool.filter((id) => !cards.has(id));
  if (fresh.length > 0) return fresh[Math.floor(random() * fresh.length)]!;
  const soonest = pool.map((id) => cards.get(id)!).sort((a, b) => a.dueAt - b.dueAt)[0];
  return soonest?.caseId ?? caseIds[0]!;
}
