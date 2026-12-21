/**
 * The name of something you can set up and practice on Solve: a practice position
 * ("practice.oll-27"), a drill ("drill.cfop.last-pair"), or a trainer case ("pll.t").
 */
import { caseById, practiceById, TWO_LOOK } from "@solvepath/algs";
import { drillById } from "@solvepath/learning";
import type { MethodId } from "@solvepath/solvers";
import type { TFunction } from "i18next";
import type { en } from "../i18n/en";
import { caseName } from "../solver/labels";

/** A practice entry's text key ("practice.oll-27" → "oll-27"). */
export const practiceKey = (id: string) => id.slice("practice.".length) as PracticeKey;
export type PracticeKey =
  | "scramble-3"
  | "scramble-5"
  | "scramble-8"
  | "f2l-1"
  | "oll-27"
  | "oll-26"
  | "pll-t"
  | "pll-ua"
  | "superflip";

type DrillKey = keyof (typeof en)["learn"]["drills"]["names"];

export function isPracticeId(id: string): boolean {
  return Boolean(practiceById(id) ?? drillById(id) ?? caseById(id));
}

export function practiceName(t: TFunction, id: string): string {
  if (practiceById(id)) return t(`practice.names.${practiceKey(id)}`);
  if (drillById(id)) return t(`learn.drills.names.${id.slice("drill.".length) as DrillKey}`);
  return caseName(t, id);
}

/**
 * The method a drill or case is practiced with, whatever method the Solve page is set to
 * (a Roux drill solved with CFOP would make no sense). Null: use the Solve page's method.
 */
export function practiceMethod(id: string): MethodId | null {
  const drill = drillById(id);
  if (drill) return drill.method;
  return caseById(id)?.set === "cmll" ? "roux" : null;
}

/** A case's title: "T perm", "OLL 45", or with its nickname, "Sune (OLL 27)". */
export function caseTitle(t: TFunction, id: string): string {
  const base = caseName(t, id);
  const nick = TWO_LOOK.cornerOrientation.find((c) => c.oll === id)?.name;
  return nick ? t("learn.algs.named", { name: nick, set: base }) : base;
}
