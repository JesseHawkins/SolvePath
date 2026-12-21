/**
 * A pretend person who scans a cube with the live scan (`CornerScanSession`): holds a
 * corner at the camera, then the opposite one, and shows a side whenever the app asks for
 * one by its color. For tests and the accuracy report.
 */
import {
  applyMoves,
  CENTER_STICKERS,
  CORNER_STICKERS,
  DEFAULT_PROFILE,
  FACES,
  ORIENTATIONS,
  solvedState,
  type CubeState,
  type Face,
  type StickerColor,
} from "@solvepath/cube-core";
import {
  CornerScanSession,
  EXTRA_SHARE,
  type CornerFrameReport,
  type CornerSessionOptions,
} from "../cornersession";
import { TARGET_SHARE } from "../guide";
import { toLab } from "../image";
import { TOP_NEIGHBOR } from "../twocorner";
import { mul, rotation, type M3, type V3 } from "./math3";
import { DEFAULT_SCENE, renderScene, type SceneSpec } from "./render";

const FPS = 15;
/** Out of view between pictures, while the cube is turned. */
const AWAY_FRAMES = 8;
/** Gives up when the app hasn't taken a picture after this long (6 seconds). */
const PATIENCE_FRAMES = 90;

/** Points the corner between the top, the back, and the right (the user's) at the camera. */
const CORNER_ON: M3 = mul(
  rotation([1, 0, 0], -Math.atan(Math.SQRT1_2)),
  rotation([0, 1, 0], Math.PI / 4),
);
/** This far away (in cubie widths), a corner fills the hexagon guide. */
const CORNER_DISTANCE = 9.6;
/** And a side fills the square guide (it's 1.5 cubies in front of the cube's middle). */
const SIDE_DISTANCE = 1.5 + ((DEFAULT_SCENE.distance - 1.5) * TARGET_SHARE) / EXTRA_SHARE;

const colorAtSpot = (state: CubeState, spot: Face): StickerColor =>
  DEFAULT_PROFILE.scheme[FACES[Math.floor(state[CENTER_STICKERS[spot]]! / 9)]!];
const faceOf = (color: StickerColor) => FACES.find((f) => DEFAULT_PROFILE.scheme[f] === color)!;

/** The 3 ways to turn the cube so the opposite corner is where the shown one was. */
const TURN_OVER = (() => {
  const facesOf = (corner: readonly number[]) => corner.map((i) => FACES[Math.floor(i / 9)]!);
  const seen = CORNER_STICKERS.find((c) =>
    facesOf(c).every((f) => (["U", "B", "R"] as Face[]).includes(f)),
  )!;
  const across = CORNER_STICKERS.find((c) =>
    facesOf(c).every((f) => (["D", "F", "L"] as Face[]).includes(f)),
  )!;
  return ORIENTATIONS.filter((o) =>
    across.includes(applyMoves(solvedState(), o.rotation)[seen[0]!]!),
  ).map((o) => o.rotation);
})();

export interface PersonOptions {
  /** Which of the 3 ways the second corner is held. */
  turn?: number;
  scene?: Partial<Omit<SceneSpec, "state" | "pose">>;
  seed?: number;
  /** How much the hand wobbles, in degrees. */
  wobble?: number;
}

export function scanLikeAPerson(
  state: CubeState,
  person: PersonOptions,
  options: CornerSessionOptions,
) {
  const scan = new CornerScanSession(options);
  const seed = person.seed ?? 1;
  const wobble = ((person.wobble ?? 2) * Math.PI) / 180;
  const captures: string[] = [];
  const reports: CornerFrameReport[] = [];
  let ms = 0;
  let t = 0;

  const look = (shown: CubeState, pose: M3, scene: Partial<SceneSpec>) => {
    const time = t / FPS;
    const hand = mul(
      rotation([0, 1, 0], wobble * Math.sin(time * 1.7)),
      rotation([1, 0, 0], wobble * Math.sin(time * 1.3)),
    );
    const image = renderScene({
      ...DEFAULT_SCENE,
      ...scene,
      ...person.scene,
      ...(scene.offset ? { offset: scene.offset } : {}),
      state: shown,
      pose: mul(hand, pose),
      seed: seed * 1000 + t,
      backgroundSeed: seed,
    });
    const start = Date.now();
    const report = scan.frame(toLab(image), (t * 1000) / FPS);
    ms += Date.now() - start;
    t++;
    reports.push(report);
    return report;
  };

  while (scan.step !== "done") {
    const step = scan.step;
    let shown = state;
    let pose: M3 = CORNER_ON;
    // Fingers hold a corner from behind, so none are in the picture.
    let scene: Partial<SceneSpec> = { distance: CORNER_DISTANCE, fingers: false };
    let offset: V3 = person.scene?.offset ?? [0, 0.15, 0];
    let what: string = step;
    if (step === "second") {
      shown = applyMoves(state, TURN_OVER[(person.turn ?? 0) % TURN_OVER.length]!);
    } else if (step === "faces" || step === "extra") {
      const color = scan.askColor!;
      const top = scan.askTopColor ?? DEFAULT_PROFILE.scheme[TOP_NEIGHBOR[faceOf(color)]];
      const turn = ORIENTATIONS.find((o) => {
        const held = applyMoves(state, o.rotation);
        return colorAtSpot(held, "B") === color && colorAtSpot(held, "U") === top;
      });
      if (!turn) throw new Error(`No side is ${color} with ${top} on top. This is a bug.`);
      shown = applyMoves(state, turn.rotation);
      pose = DEFAULT_SCENE.pose;
      scene = { distance: SIDE_DISTANCE };
      offset = person.scene?.offset ?? [0, 0, 0];
      what = `${step}:${color}`;
    }
    for (let i = 0; i < AWAY_FRAMES; i++) look(shown, pose, { ...scene, offset: [0, 0, -1000] });
    let taken = false;
    for (let i = 0; i < PATIENCE_FRAMES && !taken; i++) {
      const report = look(shown, pose, { ...scene, offset });
      taken = report.captured;
      // Manual mode: press Space as soon as it says it's ready.
      if (report.state === "ready") scan.requestCapture();
    }
    if (!taken) break;
    captures.push(what);
  }
  return { scan, captures, reports, result: scan.result(), msPerFrame: ms / t };
}
