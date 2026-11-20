/**
 * After a scan: which cube is it, and do we need to ask anything?
 *
 * - A saved cube (or the usual colors) fits: that's it, no questions.
 * - New colors with the camera's flip unknown: a picture and its mirror image fit
 *   equally well, so the user says which color was by their right hand.
 * - New colors otherwise: a new cube, to save.
 *
 * The answer the other way round is tried too: the colors the scan started from may
 * have been another cube's, which can pick the wrong way round for a new cube.
 */
import type { CubeProfile, CubeState } from "@solvepath/cube-core";
import {
  bestProfile,
  cubeForProfile,
  profileFromScan,
  takeMirrorAnswer,
  type ScanAnswer,
} from "@solvepath/vision";

export type ScanDecision =
  | { kind: "known"; answer: ScanAnswer; profile: CubeProfile; cube: CubeState }
  | { kind: "new"; answer: ScanAnswer; profile: CubeProfile; cube: CubeState }
  /** Two answers, mirror images of each other: the user picks. */
  | { kind: "ask"; choices: [ScanAnswer, ScanAnswer] };

/** The id a new cube from this scan gets until it's saved under its own. */
export const DRAFT_ID = "draft";

export function decide(
  answer: ScanAnswer,
  profiles: readonly CubeProfile[],
  draftName: string,
): ScanDecision {
  const other = answer.mirrorAnswer ?? answer.flipped;
  const answers = other ? [answer, takeMirrorAnswer(answer, other)] : [answer];
  for (const a of answers) {
    const fit = bestProfile(a.state, a.faceColors, profiles);
    if (fit) return { kind: "known", answer: a, profile: fit.profile, cube: fit.cube };
  }
  if (answers.length === 2) return { kind: "ask", choices: [answers[0]!, answers[1]!] };
  return asNew(answer, draftName);
}

/** A scan of a new cube: its own profile, and the cube in that profile's colors. */
export function asNew(
  answer: ScanAnswer,
  draftName: string,
): Extract<ScanDecision, { kind: "new" }> {
  const profile = profileFromScan(answer.faceColors, DRAFT_ID, draftName);
  const cube = cubeForProfile(answer.state, answer.faceColors, profile);
  // A cube's own colors always fit it; if not, something is badly off.
  if (!cube) throw new Error("A new cube didn't fit its own colors.");
  return { kind: "new", answer, profile, cube };
}

/** After tap-to-fix: the same cube profile, with the fixed answer. */
export function redecide(answer: ScanAnswer, profile: CubeProfile): ScanDecision | null {
  const cube = cubeForProfile(answer.state, answer.faceColors, profile);
  if (!cube) return null;
  return { kind: profile.id === DRAFT_ID ? "new" : "known", answer, profile, cube };
}
