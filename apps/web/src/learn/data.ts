/**
 * Learning Center records on this device (PLAN.md 4.2): lesson progress, drill, trainer,
 * and quiz results, and Leitner boxes. Plus gathering the Coach's numbers from them and
 * from the timer.
 */
import { review, type CoachInput, type SrsCard } from "@solvepath/learning";
import { averageOf, effectiveMs, DNF } from "@solvepath/timer";
import { db, type LessonProgress } from "../data/db";
import { useLearnPrefs } from "./prefs";

let last = 0;
/** The time now, always after the last one (so results saved together keep their order). */
const now = () => (last = Math.max(Date.now(), last + 1));
const newId = () => crypto.randomUUID();

export async function lessonStatuses(): Promise<Record<string, LessonProgress["status"]>> {
  const all = await db.learning_progress.toArray();
  return Object.fromEntries(all.map((p) => [p.lesson_id, p.status]));
}

/** Marks a lesson started (never undoes "done"). */
export async function startLesson(id: string): Promise<void> {
  await db.transaction("rw", db.learning_progress, async () => {
    const found = await db.learning_progress.get(id);
    if (!found)
      await db.learning_progress.put({ lesson_id: id, status: "started", updated_at: now() });
  });
}

export async function finishLesson(id: string): Promise<void> {
  await db.learning_progress.put({ lesson_id: id, status: "done", updated_at: now() });
}

export async function addDrillResult(drillId: string, timeMs: number, success: boolean) {
  await db.drill_results.add({
    id: newId(),
    drill_id: drillId,
    time_ms: timeMs,
    success,
    created_at: now(),
  });
}

export async function addQuizResult(lessonId: string, correct: boolean) {
  await db.quiz_results.add({ id: newId(), lesson_id: lessonId, correct, created_at: now() });
}

export async function srsCards(): Promise<Map<string, SrsCard>> {
  const all = await db.srs_state.toArray();
  return new Map(
    all.map((r) => [
      r.case_id,
      { caseId: r.case_id, box: r.box, dueAt: r.due_at, updatedAt: r.updated_at },
    ]),
  );
}

/** Saves a trainer try and moves the case's Leitner box. */
export async function addTrainerResult(
  caseId: string,
  mode: "recognize" | "execute",
  timeMs: number,
  correct: boolean,
  fast: boolean,
): Promise<void> {
  const at = now();
  await db.transaction("rw", db.trainer_results, db.srs_state, async () => {
    await db.trainer_results.add({
      id: newId(),
      case_id: caseId,
      mode,
      time_ms: timeMs,
      success: correct,
      created_at: at,
    });
    const old = await db.srs_state.get(caseId);
    const card = review(
      old && { caseId, box: old.box, dueAt: old.due_at, updatedAt: old.updated_at },
      caseId,
      { correct, fast },
      at,
    );
    await db.srs_state.put({ case_id: caseId, box: card.box, due_at: card.dueAt, updated_at: at });
  });
}

/** Everything the Coach looks at, from this device's records. */
export async function coachInput(): Promise<CoachInput> {
  const [lessons, quiz, solves, cards, trainer] = await Promise.all([
    lessonStatuses(),
    db.quiz_results.orderBy("created_at").reverse().limit(20).toArray(),
    db.solves.orderBy("created_at").toArray(),
    srsCards(),
    db.trainer_results.orderBy("created_at").reverse().limit(100).toArray(),
  ]);
  const live = solves.filter((s) => s.deleted_at === null);
  const timed = live.map((s) => ({ timeMs: s.time_ms, penalty: s.penalty }));
  const beginner = live.filter((s) => s.method === "beginner").slice(-12);
  const ao12 =
    beginner.length === 12
      ? averageOf(beginner.map((s) => ({ timeMs: s.time_ms, penalty: s.penalty })))
      : null;
  let best = DNF;
  let lastBestAt: number | null = null;
  timed.forEach((s, i) => {
    const t = effectiveMs(s);
    if (t < best) {
      best = t;
      lastBestAt = live[i]!.created_at;
    }
  });
  const prefs = useLearnPrefs.getState();
  return {
    now: now(),
    lessons,
    quiz: quiz.reverse().map((q) => ({ lesson: q.lesson_id, correct: q.correct })),
    phased: live
      .filter((s) => s.phase_splits.length === 4 && s.penalty !== "dnf")
      .slice(-12)
      .map((s) => ({ splits: s.phase_splits, timeMs: s.time_ms })),
    cards,
    trainer: trainer.reverse().map((t) => ({ caseId: t.case_id, correct: t.success })),
    solveCount: live.length,
    beginnerAo12: ao12 === null || ao12 === DNF ? null : ao12,
    lastBestAt,
    patternsMade: prefs.patternsMade,
    recentlyShown: prefs.coachShown,
  };
}
