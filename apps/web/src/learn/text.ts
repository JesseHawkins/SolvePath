/** Words for lessons and courses, looked up by id (the ids come from @solvepath/learning). */
import { lessonById, type CourseId } from "@solvepath/learning";
import type { TFunction } from "i18next";
import { en } from "../i18n/en";

type Lessons = typeof en.learn.lessons;
export type LessonText = { title: string; goal: string; p1: string; p2?: string; p3?: string };

/** The words for a lesson ("beginner.cross" → learn.lessons.beginner.cross), or null. */
function lessonEntry(id: string): LessonText | null {
  const [course, name] = id.split(".") as [string, string];
  const group = (en.learn.lessons as Record<string, Record<string, LessonText> | undefined>)[
    course
  ];
  return group?.[name] ?? null;
}

export function hasLessonText(id: string): boolean {
  return lessonEntry(id) !== null;
}

export function lessonText(t: TFunction, id: string) {
  if (!lessonEntry(id)) return null;
  const key = (field: keyof LessonText) => `learn.lessons.${id}.${field}` as const;
  const get = (field: keyof LessonText) => (t as unknown as (k: string) => string)(key(field));
  const entry = lessonEntry(id)!;
  return {
    title: get("title"),
    goal: get("goal"),
    paragraphs: (["p1", "p2", "p3"] as const).filter((f) => entry[f]).map(get),
  };
}

export function courseText(t: TFunction, id: CourseId) {
  return { title: t(`learn.courses.${id}.title`), about: t(`learn.courses.${id}.about`) };
}

export function lessonTitle(t: TFunction, id: string): string {
  return lessonText(t, id)?.title ?? (lessonById(id) ? id : "");
}

export type { Lessons };
