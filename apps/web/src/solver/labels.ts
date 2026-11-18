/** Words for stages and cases: every one comes from the text file (en.ts). */
import { caseById, TWO_LOOK } from "@solvepath/algs";
import { DEFAULT_PROFILE, OPPOSITE_FACE, type Face, type StickerColor } from "@solvepath/cube-core";
import type { SolvePlan, SolveStage } from "@solvepath/solvers";
import type { TFunction } from "i18next";

const KNOWN_STAGES = [
  "hold",
  "shortest",
  "shortest.pattern",
  "cross",
  "f2l",
  "eo",
  "ocll",
  "oll",
  "cp",
  "ep",
  "pll",
  "auf",
  "pattern",
  "beginner.cross",
  "beginner.flip",
  "beginner.corners",
  "beginner.edges",
  "beginner.yellow-cross",
  "beginner.yellow-edges",
  "beginner.yellow-corners",
  "beginner.orient",
] as const;
type StageKind = (typeof KNOWN_STAGES)[number];

export function isKnownStage(kind: string): kind is StageKind {
  return (KNOWN_STAGES as readonly string[]).includes(kind);
}

/** The face colors to use in words (the usual color scheme for now). */
const scheme = DEFAULT_PROFILE.scheme;
export const faceColor = (face: Face): StickerColor => scheme[face];
/** The face whose color is white, where the Beginner method and white-cross CFOP start. */
export const WHITE_FACE: Face = (Object.keys(scheme) as Face[]).find((f) => scheme[f] === "white")!;

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function stageText(t: TFunction, plan: SolvePlan, stage: SolveStage) {
  const kind = isKnownStage(stage.kind) ? stage.kind : "auf";
  const color = (f: Face) => t(`colors.${faceColor(f)}`);
  // The Beginner method's first color, and the color opposite it.
  const first = color(WHITE_FACE);
  const last = color(OPPOSITE_FACE[WHITE_FACE]);
  const params = {
    number: stage.number ?? 1,
    top: color(plan.hold.up),
    front: color(plan.hold.front),
    first,
    last,
  };
  const title = capital(t(`stages.${kind}.title`, params));
  const purpose = t(`stages.${kind}.purpose`, params);
  return { title, purpose };
}

export function caseName(t: TFunction, caseId: string): string {
  const [set, key] = caseId.split(".") as [string, string];
  const entry = caseById(caseId);
  if (entry) return t(`cases.${entry.set}`, { name: entry.name });
  if (set === "eo" && (key === "line" || key === "l" || key === "dot")) return t(`cases.eo.${key}`);
  if (set === "cp" && (key === "adjacent" || key === "diagonal")) return t(`cases.cp.${key}`);
  if (set === "ocll") {
    const found = TWO_LOOK.cornerOrientation.find((a) => a.id === caseId);
    if (found?.name) return t("cases.ocll", { name: found.name });
  }
  if (set === "epll") {
    const found = TWO_LOOK.edgePermutation.find((a) => a.id === caseId);
    const pll = found ? caseById(found.pll) : undefined;
    if (pll) return t("cases.pll", { name: pll.name });
  }
  return caseId;
}
