/**
 * Courses and lessons (spec 5.7): Notation first, then Beginner, then 2-Look CFOP, then
 * Full CFOP, then two other methods, Roux and ZZ. One lesson per stage. The words for each are in the app's text file; this
 * is the structure: which stages, algorithms, drill, and quiz each lesson uses.
 */
import type { DrillMethod } from "./drills";

export interface Lesson {
  id: string;
  course: CourseId;
  /** The method whose stages this lesson teaches (none for Notation). */
  method: DrillMethod | null;
  /** Solver stage kinds this lesson covers (for examples and the quiz). */
  stages: string[];
  /** Algorithms taught here, by id. */
  algIds: string[];
  /** The drill that practices it. */
  drill: string | null;
  /** A set of cases to train, if any. */
  trainer: TrainerSetId | null;
}

export type CourseId = "notation" | "beginner" | "cfop2" | "cfop" | "roux" | "zz";
export type TrainerSetId = "ocll" | "epll" | "pll" | "oll" | "cmll";

export interface Course {
  id: CourseId;
  lessons: Lesson[];
}

const lesson = (
  course: CourseId,
  name: string,
  method: DrillMethod | null,
  stages: string[],
  algIds: string[],
  drill: string | null,
  trainer: TrainerSetId | null = null,
): Lesson => ({ id: `${course}.${name}`, course, method, stages, algIds, drill, trainer });

export const COURSES: readonly Course[] = [
  {
    id: "notation",
    lessons: [lesson("notation", "turns", null, [], [], null)],
  },
  {
    id: "beginner",
    lessons: [
      lesson("beginner", "cross", "beginner", ["beginner.cross"], [], "drill.beginner.cross"),
      lesson(
        "beginner",
        "corners",
        "beginner",
        ["beginner.corners"],
        ["beginner.corner", "beginner.pull-out"],
        "drill.beginner.corners",
      ),
      lesson(
        "beginner",
        "edges",
        "beginner",
        ["beginner.edges"],
        ["beginner.edge-right", "beginner.edge-left"],
        "drill.beginner.edges",
      ),
      lesson(
        "beginner",
        "yellow-cross",
        "beginner",
        ["beginner.yellow-cross"],
        ["beginner.yellow-cross"],
        "drill.beginner.yellow-cross",
      ),
      lesson(
        "beginner",
        "yellow-edges",
        "beginner",
        ["beginner.yellow-edges"],
        ["beginner.yellow-edges"],
        "drill.beginner.yellow-edges",
      ),
      lesson(
        "beginner",
        "yellow-corners",
        "beginner",
        ["beginner.yellow-corners"],
        ["beginner.yellow-corners"],
        "drill.beginner.yellow-corners",
      ),
      lesson(
        "beginner",
        "orient",
        "beginner",
        ["beginner.orient"],
        ["beginner.orient-corner"],
        "drill.beginner.orient",
      ),
    ],
  },
  {
    id: "cfop2",
    lessons: [
      lesson("cfop2", "cross", "cfop2", ["cross"], [], "drill.cfop.cross"),
      lesson("cfop2", "f2l", "cfop2", ["f2l"], [], "drill.cfop.f2l"),
      lesson("cfop2", "eo", "cfop2", ["eo"], ["eo.line", "eo.l", "eo.dot"], "drill.cfop2.eo"),
      lesson("cfop2", "ocll", "cfop2", ["ocll"], [], "drill.cfop2.ocll", "ocll"),
      lesson("cfop2", "cp", "cfop2", ["cp"], ["cp.adjacent", "cp.diagonal"], "drill.cfop2.cp"),
      lesson("cfop2", "ep", "cfop2", ["ep"], [], "drill.cfop2.ep", "epll"),
    ],
  },
  {
    id: "cfop",
    lessons: [
      lesson("cfop", "f2l", "cfop", ["f2l"], [], "drill.cfop.last-pair"),
      lesson("cfop", "pll", "cfop", ["pll"], [], "drill.cfop.pll", "pll"),
      lesson("cfop", "oll", "cfop", ["oll"], [], "drill.cfop.oll", "oll"),
    ],
  },
  {
    id: "roux",
    lessons: [
      lesson("roux", "fb", "roux", ["roux.fb"], [], "drill.roux.fb"),
      lesson("roux", "sb", "roux", ["roux.sb"], [], "drill.roux.sb"),
      lesson("roux", "cmll", "roux", ["roux.cmll"], [], "drill.roux.cmll", "cmll"),
      lesson("roux", "lse", "roux", ["roux.eo", "roux.ulur", "roux.lse"], [], "drill.roux.lse"),
    ],
  },
  {
    id: "zz",
    lessons: [
      lesson("zz", "eoline", "zz", ["zz.eoline"], [], "drill.zz.eoline"),
      lesson("zz", "blocks", "zz", ["zz.left", "zz.right"], [], "drill.zz.left"),
      lesson("zz", "ll", "zz", ["ocll", "pll"], [], "drill.zz.ll", "ocll"),
    ],
  },
];

export const LESSONS: readonly Lesson[] = COURSES.flatMap((c) => c.lessons);

export function lessonById(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}
