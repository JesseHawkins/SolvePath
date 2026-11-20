/** Words for stages and cases: every one comes from the text file (en.ts). */
import { caseById, cmllById, TWO_LOOK } from "@solvepath/algs";
import {
  FACES,
  faceWord,
  OPPOSITE_FACE,
  type ColorWord,
  type Face,
  type Move,
} from "@solvepath/cube-core";
import type { SolvePlan, SolveStage } from "@solvepath/solvers";
import type { TFunction } from "i18next";
import { activeProfile } from "../settings/profiles";
import { moveWay } from "./moveWords";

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
  "roux.fb",
  "roux.sb",
  "roux.cmll",
  "roux.eo",
  "roux.ulur",
  "roux.lse",
  "zz.eoline",
  "zz.left",
  "zz.right",
  "fix",
  "setup",
] as const;
type StageKind = (typeof KNOWN_STAGES)[number];

export function isKnownStage(kind: string): kind is StageKind {
  return (KNOWN_STAGES as readonly string[]).includes(kind);
}

/** The word for a face's color, on the cube in use (a pink cube says "pink"). */
export const faceColor = (face: Face): ColorWord => faceWord(activeProfile(), face);
/**
 * The face whose color is white on the cube in use, where the Beginner method and
 * white-cross CFOP start. (On a cube with other colors, the color in white's place.)
 */
export function whiteFace(): Face {
  const { scheme } = activeProfile();
  return FACES.find((f) => scheme[f] === "white")!;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function stageText(t: TFunction, plan: SolvePlan, stage: SolveStage) {
  const kind = isKnownStage(stage.kind) ? stage.kind : "auf";
  const color = (f: Face) => t(`colors.${faceColor(f)}`);
  // The Beginner method's first color, and the color opposite it.
  const white = whiteFace();
  const first = color(white);
  const last = color(OPPOSITE_FACE[white]);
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
  const cmll = cmllById(caseId);
  if (cmll) return t("cases.cmll", { name: cmll.name });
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

/** Plain words for a move: "Turn the right side up, away from you." */
export function moveText(t: TFunction, move: Move): string {
  const way = moveWay(move);
  let wayText: string = t(`moveWords.ways.${way}`);
  // Clockwise for the back means as seen from the front (the way the arrow shows it).
  if ((move.family === "B" || move.family === "Bw") && way !== "twice") {
    wayText = t("moveWords.fromFront", { way: wayText });
  }
  return t("moveWords.turn", { part: t(`moveWords.parts.${move.family}`), way: wayText });
}
