/**
 * The Coach (spec 5.7, PLAN.md 8.4): plain rules, no AI. Each rule looks at the player's
 * own numbers and may suggest one next step, with the numbers it used, so anyone can see
 * why. The top 1 to 3 suggestions are shown, at most one per kind.
 */
import rulesData from "../data/coach-rules.json" with { type: "json" };
import { COURSES, LESSONS } from "./courses";
import type { SrsCard } from "./leitner";
import { TRAINER_SETS } from "./trainers";

export type CoachCategory = "start" | "learn" | "drill" | "train" | "path" | "fun";

export interface CoachAction {
  lesson?: string;
  drill?: string;
  trainer?: string;
  page?: string;
  guide?: string;
}

interface RuleData {
  id: string;
  category: CoachCategory;
  score?: number;
  numbers?: Record<string, number>;
  action: CoachAction;
}

const DATA = rulesData as {
  categories: Record<CoachCategory, number>;
  rules: RuleData[];
};

export const COACH_RULES: readonly RuleData[] = DATA.rules;

/** What the Coach looks at. All of it is the player's own, on this device. */
export interface CoachInput {
  now: number;
  /** Lessons started or done, by id. */
  lessons: Readonly<Record<string, "started" | "done">>;
  /** Recent "Next move?" answers, newest last. */
  quiz: readonly { lesson: string; correct: boolean }[];
  /** Recent timed solves with 4-part splits (cross, F2L, OLL, PLL), newest last. */
  phased: readonly { splits: readonly number[]; timeMs: number }[];
  /** Leitner cards, by case id. */
  cards: ReadonlyMap<string, SrsCard>;
  /** Recent trainer tries, newest last. */
  trainer: readonly { caseId: string; correct: boolean }[];
  /** Timed solves in all. */
  solveCount: number;
  /** Average of 12 of recent solves done the Beginner way (ms), if any. */
  beginnerAo12: number | null;
  /** When the best single was last beaten (ms since 1970), if ever. */
  lastBestAt: number | null;
  patternsMade: number;
  /** Rules shown lately (so suggestions take turns). */
  recentlyShown: readonly string[];
}

export interface Suggestion {
  rule: string;
  category: CoachCategory;
  score: number;
  /** The numbers behind it (for the reason and "Why?"). */
  numbers: Record<string, number | string>;
  action: CoachAction;
}

const DAY = 24 * 60 * 60 * 1000;
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const pct = (x: number) => Math.round(x * 100);
const secs = (ms: number) => Math.round(ms / 100) / 10;

type Check = (
  input: CoachInput,
  n: Record<string, number>,
) => { strength: number; numbers: Record<string, number | string>; action?: CoachAction } | null;

const lessonDone = (input: CoachInput, id: string) => input.lessons[id] === "done";
const courseDone = (input: CoachInput, course: string) =>
  COURSES.find((c) => c.id === course)!.lessons.every((l) => lessonDone(input, l.id));

/** The phased solves' parts as shares of the whole: [cross, f2l, oll, pll]. */
function phaseShares(input: CoachInput, count: number) {
  const recent = input.phased.filter((s) => s.splits.length === 4 && s.timeMs > 0).slice(-count);
  if (recent.length < count) return null;
  const part = (i: number) => mean(recent.map((s) => s.splits[i]!));
  const total = mean(recent.map((s) => s.timeMs));
  return { cross: part(0), f2l: part(1), ll: part(2) + part(3), total };
}

const CHECKS: Record<string, Check> = {
  "start.notation": (input) =>
    lessonDone(input, "notation.turns") ? null : { strength: 0, numbers: {} },

  "continue.lesson": (input) => {
    const started = LESSONS.find((l) => input.lessons[l.id] === "started");
    return started
      ? { strength: 0, numbers: { lesson: started.id }, action: { lesson: started.id } }
      : null;
  },

  "quiz.weak-lesson": (input, n) => {
    const recent = input.quiz.slice(-n.lookBack!);
    const wrong = new Map<string, number>();
    for (const q of recent) if (!q.correct) wrong.set(q.lesson, (wrong.get(q.lesson) ?? 0) + 1);
    const worst = [...wrong].sort((a, b) => b[1] - a[1])[0];
    if (!worst || worst[1] < n.wrong!) return null;
    const tries = recent.filter((q) => q.lesson === worst[0]).length;
    return {
      strength: worst[1],
      numbers: { lesson: worst[0], wrong: worst[1], tries },
      action: { lesson: worst[0] },
    };
  },

  "phase.f2l-heavy": (input, n) => {
    const s = phaseShares(input, n.solves!);
    if (!s || s.f2l / s.total <= n.share!) return null;
    return {
      strength: pct(s.f2l / s.total - n.share!),
      numbers: { seconds: secs(s.f2l), percent: pct(s.f2l / s.total), solves: n.solves! },
    };
  },

  "phase.cross-slow": (input, n) => {
    const s = phaseShares(input, n.solves!);
    if (!s || (s.cross / 1000 <= n.seconds! && s.cross / s.total <= n.share!)) return null;
    return {
      strength: Math.round(s.cross / 1000 - n.seconds!),
      numbers: { seconds: secs(s.cross), percent: pct(s.cross / s.total), solves: n.solves! },
    };
  },

  "phase.ll-heavy": (input, n) => {
    const s = phaseShares(input, n.solves!);
    if (!s || s.ll / s.total <= n.share!) return null;
    return {
      strength: pct(s.ll / s.total - n.share!),
      numbers: { seconds: secs(s.ll), percent: pct(s.ll / s.total), solves: n.solves! },
    };
  },

  "trainer.weak-cases": (input, n) => {
    const byCase = new Map<string, { right: number; tries: number }>();
    for (const t of input.trainer) {
      const c = byCase.get(t.caseId) ?? { right: 0, tries: 0 };
      c.tries++;
      if (t.correct) c.right++;
      byCase.set(t.caseId, c);
    }
    const weak = [...byCase]
      .filter(([, c]) => c.tries >= n.tries! && c.right / c.tries < n.accuracy!)
      .sort((a, b) => a[1].right / a[1].tries - b[1].right / b[1].tries)
      .slice(0, n.most);
    if (weak.length === 0) return null;
    const [first, stats] = weak[0]!;
    const set = Object.entries(TRAINER_SETS).find(([, ids]) => ids.includes(first))?.[0];
    return {
      strength: weak.length,
      numbers: {
        case: first,
        missed: stats.tries - stats.right,
        tries: stats.tries,
        cases: weak.length,
      },
      action: { trainer: set ?? "pll" },
    };
  },

  "srs.due": (input, n) => {
    const due = [...input.cards.values()].filter((c) => c.dueAt <= input.now);
    if (due.length < n.due!) return null;
    const set =
      Object.entries(TRAINER_SETS).find(([, ids]) =>
        due.some((c) => ids.includes(c.caseId)),
      )?.[0] ?? "pll";
    return {
      strength: due.length - n.due!,
      numbers: { due: due.length },
      action: { trainer: set },
    };
  },

  "path.to-cfop2": (input, n) => {
    if (!courseDone(input, "beginner") || input.lessons["cfop2.cross"]) return null;
    if (input.beginnerAo12 === null || input.beginnerAo12 >= n.ao12Seconds! * 1000) return null;
    return { strength: 0, numbers: { ao12: secs(input.beginnerAo12) } };
  },

  "path.full-pll": (input, n) => {
    if (!courseDone(input, "cfop2") || input.lessons["cfop.pll"]) return null;
    const ids = TRAINER_SETS.epll;
    if (!ids.every((id) => (input.cards.get(id)?.box ?? 0) >= n.box!)) return null;
    return { strength: 0, numbers: { cases: ids.length } };
  },

  "path.full-oll": (input, n) => {
    if (input.lessons["cfop.oll"]) return null;
    const known = TRAINER_SETS.pll.filter((id) => (input.cards.get(id)?.box ?? 0) >= 3).length;
    if (known < n.known!) return null;
    return { strength: 0, numbers: { known, of: TRAINER_SETS.pll.length } };
  },

  "path.alt-methods": (input, n) => {
    if (!courseDone(input, "beginner") || !input.lessons["cfop2.cross"]) return null;
    if (input.solveCount < n.solves!) return null;
    return { strength: 0, numbers: { solves: input.solveCount } };
  },

  "variety.plateau": (input, n) => {
    if (input.solveCount < n.solves! || input.lastBestAt === null) return null;
    const days = Math.floor((input.now - input.lastBestAt) / DAY);
    if (days < n.days!) return null;
    return { strength: 0, numbers: { days, solves: input.solveCount } };
  },

  "fun.patterns": (input, n) =>
    input.patternsMade === 0 && input.solveCount >= n.solves!
      ? { strength: 0, numbers: { solves: input.solveCount } }
      : null,
};

/** Every rule that applies, best first (before picking the top few). */
export function allSuggestions(input: CoachInput): Suggestion[] {
  const out: Suggestion[] = [];
  for (const rule of COACH_RULES) {
    const check = CHECKS[rule.id];
    if (!check) throw new Error(`No check for Coach rule "${rule.id}"`);
    const found = check(input, rule.numbers ?? {});
    if (!found) continue;
    const shownLately = input.recentlyShown.includes(rule.id) ? -5 : 0;
    out.push({
      rule: rule.id,
      category: rule.category,
      score: DATA.categories[rule.category] + (rule.score ?? 0) + found.strength + shownLately,
      numbers: found.numbers,
      action: found.action ?? rule.action,
    });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** The top 1 to 3 suggestions, at most one per kind. */
export function coach(input: CoachInput, most = 3): Suggestion[] {
  const seen = new Set<CoachCategory>();
  const out: Suggestion[] = [];
  for (const s of allSuggestions(input)) {
    if (seen.has(s.category)) continue;
    seen.add(s.category);
    out.push(s);
    if (out.length === most) break;
  }
  return out;
}
