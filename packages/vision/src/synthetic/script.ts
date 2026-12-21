/** A scripted "Six sides" scan: a list of frames, each a scene, so tests know the right answer. */
import {
  applyMoves,
  CENTER_STICKERS,
  FACES,
  ORIENTATIONS,
  type CubeState,
  type Face,
} from "@solvepath/cube-core";
import { EXTRA_SHARE, FACE_ORDER } from "../cornersession";
import { TARGET_SHARE } from "../guide";
import { TOP_NEIGHBOR } from "../twocorner";
import { DEFAULT_SCENE, type SceneSpec } from "./render";
import { IDENTITY, mul, rotation } from "./math3";

export interface ScriptFrame {
  scene: SceneSpec;
}

export interface ScriptOptions {
  /** Frames per second of the vision loop. */
  fps?: number;
  /** How long each side is held still. */
  holdSeconds?: number;
  /** How long the cube is out of view between sides. */
  turnSeconds?: number;
  /** How much the hand wobbles, in degrees. */
  wobble?: number;
  scene?: Partial<Omit<SceneSpec, "state" | "pose">>;
  seed?: number;
}

export interface SixSidesScript {
  /** The cube's true state. */
  state: CubeState;
  frames: ScriptFrame[];
}

/**
 * A "Six sides" scan, the way the app asks for it: each side by its usual
 * color, in the app's order, held straight at the camera with the asked
 * color on top. Between sides the cube is out of view for a moment, as if
 * it were being turned.
 */
export function sixSides(state: CubeState, options: ScriptOptions = {}): SixSidesScript {
  const fps = options.fps ?? 15;
  const holdFrames = Math.round((options.holdSeconds ?? 3) * fps);
  const gapFrames = Math.round((options.turnSeconds ?? 0.6) * fps);
  const wobble = ((options.wobble ?? 2) * Math.PI) / 180;
  const seed = options.seed ?? 1;
  const frames: ScriptFrame[] = [];
  const centerFace = (s: CubeState, spot: Face) => FACES[Math.floor(s[CENTER_STICKERS[spot]]! / 9)];
  // Held close enough to fill the face guide.
  // (The face is 1.5 cubie widths in front of the cube's center.)
  const distance =
    options.scene?.distance ?? 1.5 + ((DEFAULT_SCENE.distance - 1.5) * TARGET_SHARE) / EXTRA_SHARE;
  let t = 0;
  const push = (shown: CubeState, away: boolean) => {
    const time = t / fps;
    frames.push({
      scene: {
        ...DEFAULT_SCENE,
        ...options.scene,
        state: shown,
        distance,
        pose: mul(
          rotation([0, 1, 0], wobble * Math.sin(time * 1.7)),
          rotation([1, 0, 0], wobble * Math.sin(time * 1.3)),
        ),
        grip: IDENTITY,
        offset: away ? [0, 0, -1000] : (options.scene?.offset ?? [0, 0, 0]),
        seed: seed * 1000 + t,
        backgroundSeed: seed,
      },
    });
    t++;
  };
  FACE_ORDER.forEach((face) => {
    // The camera sees the cube's B spot: turn the whole cube so that's this face, with its top up.
    const turn = ORIENTATIONS.find((o) => {
      const held = applyMoves(state, o.rotation);
      return centerFace(held, "B") === face && centerFace(held, "U") === TOP_NEIGHBOR[face];
    });
    if (!turn) throw new Error(`No way to show ${face}. This is a bug.`);
    const shown = applyMoves(state, turn.rotation);
    for (let i = 0; i < gapFrames; i++) push(shown, true);
    for (let i = 0; i < holdFrames; i++) push(shown, false);
  });
  return { state, frames };
}
