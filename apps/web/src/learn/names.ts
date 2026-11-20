/**
 * The name of something you can set up and practice on Solve: a practice position
 * ("practice.oll-27"), a drill ("drill.cfop.last-pair"), or a trainer case ("pll.t").
 */
import { caseById, practiceById } from "@solvepath/algs";
import { drillById } from "@solvepath/learning";
import type { TFunction } from "i18next";
import type { en } from "../i18n/en";
import { practiceKey } from "../routes/Practice";
import { caseName } from "../solver/labels";

type DrillKey = keyof (typeof en)["learn"]["drills"]["names"];

export function isPracticeId(id: string): boolean {
  return Boolean(practiceById(id) ?? drillById(id) ?? caseById(id));
}

export function practiceName(t: TFunction, id: string): string {
  if (practiceById(id)) return t(`practice.names.${practiceKey(id)}`);
  if (drillById(id)) return t(`learn.drills.names.${id.slice("drill.".length) as DrillKey}`);
  return caseName(t, id);
}
