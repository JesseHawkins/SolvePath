/**
 * A cube scan, one camera frame at a time (PLAN.md 5.5). Accuracy first.
 *
 * The user lines the cube up with a fixed target grid (guide.ts). A face is
 * only taken when it's lined up, straight at the camera, and held still:
 *
 * - Automatic: once lined up, a 3-2-1 countdown runs (half a second each).
 *   Moving out of line stops it. The colors are averaged over the countdown.
 * - Manual: once lined up, the user presses Space (or a button).
 *
 * After each capture the cube has to leave the grid (spin, tip, or move
 * away) before the next one, and a face we already have is never taken
 * twice. The order is four sides, then the top, then the bottom.
 */
import { assembleCube, type AssembleResult, type FaceScan } from "./assemble";
import { COUNTDOWN_STEP_MS, COUNTDOWN_STEPS, type CaptureMode, type CaptureState } from "./capture";
import { colorDistance, medianLab, type Lab } from "./color";
import { fitGrid, type Box, type GridPose } from "./grid";
import {
  alignment,
  alignmentAdvice,
  facesCamera,
  KEEP_ALIGNMENT,
  MIN_ALIGNMENT,
  searchArea,
  type AlignmentAdvice,
} from "./guide";
import { applyGain, exposureGain, type LabImage } from "./image";
import { GLARE_LIMIT, sampleStickers } from "./sample";
import type { Face } from "@solvepath/cube-core";

export type ScanStep = "sides" | "top" | "bottom" | "done";

/** What to tell the user right now. The app turns these into words. */
export type ScanHint =
  | "find-cube"
  | AlignmentAdvice
  | "hold-still"
  | "press-space"
  | "next-side"
  | "seen"
  | "tip-top"
  | "tip-bottom"
  | "done"
  | "rescan";

export interface FrameReport {
  /** Where the face is, if we think we see one. */
  pose: GridPose | null;
  /** How well the face lines up with the target (0 to 1). */
  alignment: number;
  /** True if the face is lined up, straight, and still. */
  aligned: boolean;
  state: CaptureState;
  /** 3, 2, or 1 during the countdown, else null. */
  countdown: number | null;
  /** Set on the frame a face is captured. */
  captured: "side" | "top" | "bottom" | null;
  step: ScanStep;
  sides: number;
  hint: ScanHint;
  /** Colors read this frame (camera order), for drawing on screen. */
  colors: Lab[] | null;
}

export interface SessionOptions {
  /**
   * True if the camera picture is flipped left to right (from calibration).
   * "unknown" works for cubes with known colors (see assembleCube).
   */
  mirrored: boolean | "unknown";
  knownColors?: Readonly<Record<Face, Lab>> | null;
  /** Automatic (countdown) or manual (Space) capture. Default automatic. */
  mode?: CaptureMode;
}

/** How much being near the target counts when choosing between possible faces. */
const TARGET_PRIOR = 0.15;
/** Lowest grid score that can count as a face. */
export const MIN_SCORE = 0.28;
/** In manual mode, how many lined-up frames we read after the key press. */
const MANUAL_FRAMES = 3;
/**
 * The countdown survives this many bad frames in a row. The face finder's
 * answer wobbles by a few pixels from frame to frame even when the cube is
 * perfectly still, so one or two off frames don't mean the cube moved.
 */
const GRACE_FRAMES = 2;
/** After a capture, the face must be out of line this many frames in a row before the next one. */
const RELEASE_FRAMES = 3;
/** Most a sticker's color may change between frames and still count as still. */
const MAX_CHANGE = 0.06;
/**
 * How far the colors may drift from where a countdown started: on average
 * over the face, and for any one sticker (shine can move one or two).
 * More means it's turning into a different face.
 */
const FACE_DRIFT = 0.06;
const STICKER_DRIFT = 0.2;
/** Two faces are the same if their stickers differ by less than this on average. */
const SAME_FACE = 0.05;
/** How fast the brightening follows the light (share per frame). */
const GAIN_SPEED = 0.1;

interface Seen {
  pose: GridPose;
  colors: Lab[];
  glare: number[];
}

const faceDifference = (p: readonly (Lab | null)[], q: readonly (Lab | null)[]) => {
  let sum = 0;
  let n = 0;
  p.forEach((c, i) => {
    const d = q[i];
    if (c && d) {
      sum += colorDistance(c, d);
      n++;
    }
  });
  return n ? sum / n : Infinity;
};

/** A face turned a quarter turn clockwise on screen (camera order). */
const turned = (f: FaceScan): FaceScan => [6, 3, 0, 7, 4, 1, 8, 5, 2].map((i) => f[i]!);

/** True if two faces show the same stickers, however the face was turned. */
function sameFace(a: FaceScan, b: FaceScan): boolean {
  let g = a;
  for (let k = 0; k < 4; k++, g = turned(g)) if (faceDifference(g, b) < SAME_FACE) return true;
  return false;
}

export class ScanSession {
  private readonly options: SessionOptions;
  mode: CaptureMode;
  private previous: GridPose | null = null;
  private last: Seen | null = null;
  /** Frames read for the face being captured (countdown or manual). */
  private gathering: Seen[] = [];
  private countdownStart: number | null = null;
  private badFrames = 0;
  private captureRequested = false;
  /** True after a capture, until the cube has left the grid. */
  private waitingForChange = false;
  private offFrames = 0;
  private lastState: CaptureState = "searching";
  readonly sides: FaceScan[] = [];
  top: FaceScan | null = null;
  bottom: FaceScan | null = null;
  step: ScanStep = "sides";
  private assembled: AssembleResult | null = null;
  /** How much the last picture was brightened (1 = not at all). Lets the app say "more light, please". */
  gain = 1;
  private gainSet = false;

  constructor(options: SessionOptions) {
    this.options = options;
    this.mode = options.mode ?? "auto";
  }

  /** All faces captured so far. */
  private captured(): FaceScan[] {
    return [...this.sides, ...(this.top ? [this.top] : [])];
  }

  /**
   * Manual mode: the user pressed Space. Returns false if the face isn't
   * lined up yet (nothing happens then).
   */
  requestCapture(): boolean {
    if (this.lastState !== "ready") return false;
    this.captureRequested = true;
    this.gathering = [];
    return true;
  }

  /**
   * Reads one frame. `target` is the target grid (guideTarget), and `time`
   * is when the frame was taken, in milliseconds (any clock that counts up).
   */
  frame(image: LabImage, target: Box, time: number): FrameReport {
    if (this.step === "done") return this.report("done", null, 0, false, null, null);
    const area = searchArea(target);

    // Brighten a dark picture first, like a camera's auto exposure.
    // Change slowly, so the same color looks the same on every face.
    const wanted = exposureGain(image, area);
    // Start at the right level on the first frame, then follow slowly.
    this.gain = this.gainSet ? this.gain * (1 - GAIN_SPEED) + wanted * GAIN_SPEED : wanted;
    this.gainSet = true;
    applyGain(image, area, Math.abs(this.gain - 1) < 0.02 ? 1 : this.gain);

    // The target is the best first guess: that's where the user is putting the cube.
    const targetPose: GridPose = {
      cx: target.x + target.width / 2,
      cy: target.y + target.height / 2,
      size: target.height,
      aspect: 1,
      angle: 0,
    };
    // Faces near the target are more likely (the user is lining up with it). This breaks
    // near-ties, like a grid shifted one sticker onto a dim background.
    const fit = fitGrid(image, {
      box: area,
      previous: this.previous,
      hints: [targetPose],
      prior: (pose) => TARGET_PRIOR * alignment(pose, target),
    });
    if (!fit || fit.score < MIN_SCORE) {
      this.previous = null;
      this.last = null;
      return this.offLine("searching", null, 0, null);
    }
    this.previous = fit.pose;
    const samples = sampleStickers(image, fit.pose);
    const seen: Seen = {
      pose: fit.pose,
      colors: samples.map((s) => s.color),
      glare: samples.map((s) => s.glare),
    };
    // Still means the colors hold steady (a moving or blurry cube changes them). We don't
    // judge by position: the finder's answer can jump a few pixels on a still cube, and
    // being lined up with the fixed grid already keeps the cube in place.
    const still =
      this.last !== null &&
      Math.max(...seen.colors.map((c, i) => colorDistance(c, this.last!.colors[i]!))) <= MAX_CHANGE;
    this.last = seen;
    const overlap = alignment(fit.pose, target);
    const holding =
      this.countdownStart !== null || this.captureRequested || this.lastState === "ready";
    const needed = holding ? KEEP_ALIGNMENT : MIN_ALIGNMENT;
    const aligned = still && overlap >= needed && facesCamera(fit.pose);
    if (!aligned) {
      const advice = alignmentAdvice(fit.pose, target);
      return this.offLine("adjust", fit.pose, overlap, seen.colors, advice ?? "hold-still");
    }

    // Lined up.
    this.offFrames = 0;
    this.badFrames = 0;
    const colors = seen.colors;
    // A countdown belongs to one face. If the colors drifted away from where it started
    // (the cube was slowly turned or tipped), start over.
    const first = this.gathering[0];
    if (
      first &&
      (faceDifference(first.colors, colors) > FACE_DRIFT ||
        Math.max(...colors.map((c, i) => colorDistance(c, first.colors[i]!))) > STICKER_DRIFT)
    ) {
      this.cancel();
    }
    if (this.waitingForChange || this.captured().some((f) => sameFace(f, colors))) {
      this.cancel();
      const hint = this.waitingForChange ? this.moveOnHint() : "seen";
      return this.report("wait", fit.pose, overlap, true, colors, hint);
    }

    if (this.mode === "manual") {
      if (!this.captureRequested) {
        return this.report("ready", fit.pose, overlap, true, colors, "press-space");
      }
      this.gathering.push(seen);
      if (this.gathering.length >= MANUAL_FRAMES) return this.capture(fit.pose, overlap, colors);
      return this.report("capturing", fit.pose, overlap, true, colors, "hold-still");
    }

    // Automatic: count down while it stays lined up.
    this.countdownStart ??= time;
    this.gathering.push(seen);
    const elapsed = time - this.countdownStart;
    if (elapsed >= COUNTDOWN_STEP_MS * COUNTDOWN_STEPS)
      return this.capture(fit.pose, overlap, colors);
    const count = COUNTDOWN_STEPS - Math.floor(elapsed / COUNTDOWN_STEP_MS);
    return this.report("countdown", fit.pose, overlap, true, colors, "hold-still", count);
  }

  /** A frame where the face isn't lined up (or there's no face). */
  private offLine(
    state: "searching" | "adjust",
    pose: GridPose | null,
    overlap: number,
    colors: Lab[] | null,
    advice?: ScanHint,
  ): FrameReport {
    this.offFrames++;
    if (this.offFrames >= RELEASE_FRAMES) this.waitingForChange = false;
    // A bad frame or two in the middle of a countdown is forgiven.
    if (this.countdownStart !== null || this.captureRequested) {
      this.badFrames++;
      if (this.badFrames <= GRACE_FRAMES) {
        const count = this.countdownStart !== null ? this.lastCountdown : null;
        const holding = this.countdownStart !== null ? "countdown" : "capturing";
        return this.report(holding, pose, overlap, false, colors, "hold-still", count);
      }
      this.cancel();
    }
    let hint: ScanHint;
    if (this.waitingForChange) hint = this.moveOnHint();
    else if (state === "adjust" && advice) hint = advice;
    else hint = this.sides.length === 0 ? "find-cube" : this.moveOnHint();
    return this.report(state, pose, overlap, false, colors, hint);
  }

  private lastCountdown: number | null = null;

  private cancel() {
    this.countdownStart = null;
    this.captureRequested = false;
    this.gathering = [];
    this.badFrames = 0;
  }

  private moveOnHint(): ScanHint {
    return this.step === "sides" ? "next-side" : this.step === "top" ? "tip-top" : "tip-bottom";
  }

  private capture(pose: GridPose, overlap: number, colors: Lab[]): FrameReport {
    const frames = this.gathering;
    const scan: FaceScan = colors.map((_, i) => {
      const shiny = frames.filter((f) => f.glare[i]! > GLARE_LIMIT).length > frames.length / 2;
      return shiny ? null : medianLab(frames.map((f) => f.colors[i]!));
    });
    this.cancel();
    this.waitingForChange = true;
    this.offFrames = 0;
    let kind: "side" | "top" | "bottom";
    if (this.step === "sides") {
      this.sides.push(scan);
      if (this.sides.length === 4) this.step = "top";
      kind = "side";
    } else if (this.step === "top") {
      this.top = scan;
      this.step = "bottom";
      kind = "top";
    } else {
      this.bottom = scan;
      this.step = "done";
      this.assembled = assembleCube({
        sides: this.sides,
        top: this.top!,
        bottom: scan,
        // The spin direction isn't needed: with the right flip setting the
        // colors give one answer (PLAN.md 5.5, M2 findings).
        spin: null,
        mirrored: this.options.mirrored,
        knownColors: this.options.knownColors ?? null,
      });
      kind = "bottom";
    }
    const shown = scan.map((c, i) => c ?? colors[i]!);
    const state = this.step === "done" ? "done" : "wait";
    return { ...this.report(state, pose, overlap, true, shown, null), captured: kind };
  }

  result(): AssembleResult | null {
    return this.assembled;
  }

  private report(
    state: CaptureState,
    pose: GridPose | null,
    overlap: number,
    aligned: boolean,
    colors: Lab[] | null,
    hint: ScanHint | null,
    countdown: number | null = null,
  ): FrameReport {
    this.lastState = state;
    this.lastCountdown = countdown;
    let finalHint: ScanHint;
    if (this.step === "done") finalHint = this.assembled?.ok ? "done" : "rescan";
    else finalHint = hint ?? this.moveOnHint();
    return {
      pose,
      alignment: overlap,
      aligned,
      state,
      countdown,
      captured: null,
      step: this.step,
      sides: this.sides.length,
      hint: finalHint,
      colors,
    };
  }
}
