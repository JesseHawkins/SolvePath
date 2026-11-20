/**
 * Everything the app saves in IndexedDB, through Dexie (PLAN.md 4). One database,
 * "solvepath", on this device. Record shapes follow the PLAN's collections so they can
 * sync later unchanged. Add a table with a new `version`, never by changing an old one.
 */
import Dexie, { type Table } from "dexie";
import type { Penalty } from "@solvepath/timer";
import type { ScrambleKind, TimerMethod } from "../timer/settings";

/** Session names come from a list, plus a number ("Practice 2"). Never typed. */
export const SESSION_NAMES = [
  "practice",
  "warmup",
  "morning",
  "evening",
  "weekend",
  "challenge",
  "imported",
] as const;
export type SessionName = (typeof SESSION_NAMES)[number];

export interface SessionRecord {
  id: string;
  name: SessionName;
  number: number;
  order: number;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface SolveRecord {
  id: string;
  session: string;
  /** The puzzle (WCA event id). Only 3x3 for now. */
  event: "333";
  /** This player's running solve count when the solve was saved. */
  player_solve_number: number;
  time_ms: number;
  penalty: Penalty;
  scramble: string;
  scramble_id: string | null;
  scramble_kind: ScrambleKind | "practice" | "weekly";
  method: TimerMethod;
  guided: boolean;
  /** Each phase's time (ms); empty without phases. */
  phase_splits: number[];
  inspection_ms: number | null;
  source: "timer" | "guided" | "virtual" | "import";
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface LessonProgress {
  lesson_id: string;
  status: "started" | "done";
  updated_at: number;
}

export interface DrillResult {
  id: string;
  drill_id: string;
  time_ms: number;
  success: boolean;
  created_at: number;
}

export interface TrainerResult {
  id: string;
  case_id: string;
  mode: "recognize" | "execute";
  time_ms: number;
  success: boolean;
  created_at: number;
}

export interface SrsRecord {
  case_id: string;
  box: number;
  due_at: number;
  updated_at: number;
}

export interface QuizResult {
  id: string;
  lesson_id: string;
  correct: boolean;
  created_at: number;
}

class SolvePathDb extends Dexie {
  sessions!: Table<SessionRecord, string>;
  solves!: Table<SolveRecord, string>;
  learning_progress!: Table<LessonProgress, string>;
  drill_results!: Table<DrillResult, string>;
  trainer_results!: Table<TrainerResult, string>;
  srs_state!: Table<SrsRecord, string>;
  quiz_results!: Table<QuizResult, string>;

  constructor() {
    super("solvepath");
    this.version(1).stores({
      sessions: "id, order",
      solves: "id, session, created_at, player_solve_number",
    });
    this.version(2).stores({
      learning_progress: "lesson_id",
      drill_results: "id, drill_id, created_at",
      trainer_results: "id, case_id, created_at",
      srs_state: "case_id",
      quiz_results: "id, lesson_id, created_at",
    });
  }
}

export const db = new SolvePathDb();
