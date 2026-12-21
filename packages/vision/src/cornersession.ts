/**
 * A two-corner cube scan, one camera frame at a time (PLAN.md 5.5).
 *
 * 1. The user holds the cube with one corner toward the camera, lined up
 *    with the hexagon guide. That shows three faces.
 * 2. They turn the cube over so the opposite corner points at the camera.
 *    That shows the other three faces.
 * 3. Only then are the colors compared, all 54 stickers together, so every
 *    color is in view and each one must turn up exactly 9 times.
 * 4. If the answer isn't clear, we ask for one face straight on, showing
 *    the color of its center (a letter in the middle of the square guide).
 *
 * The capture rules (countdown or Space, wait for a change) are in capture.ts.
 */
import {
  DEFAULT_PROFILE,
  type CubeProfile,
  type Face,
  type StickerColor,
} from "@solvepath/cube-core";
import { CaptureGate, type CaptureMode, type CaptureState } from "./capture";
import { nameWithProfile } from "./profile";
import { colorDistance, medianLab, type Lab } from "./color";
import {
  CORNER_FOUND,
  cornerTemplate,
  fitCorner,
  pointError,
  sampleCorner,
  upsideDown,
  type CornerFit,
  type Point,
} from "./corner";
import { fitGrid, type Box, type GridPose } from "./grid";
import { alignment, alignmentAdvice, facesCamera, KEEP_ALIGNMENT, MIN_ALIGNMENT } from "./guide";
import { applyGain, exposureGain, type LabImage } from "./image";
import { LightCoach, type LightAdvice } from "./light";
import { GLARE_LIMIT, sampleStickers } from "./sample";
import {
  assembleSixFaces,
  assembleTwoCorners,
  heldColors,
  secondCornerColors,
  TOP_NEIGHBOR,
  worstFace,
  type CornerReading,
  type ExtraReading,
  type TwoCornerResult,
} from "./twocorner";

/**
 * "faces": too little light for corner pictures, so each face is shown
 * straight on, one at a time (the face toward the screen gets its light).
 */
export type CornerStep = "first" | "second" | "extra" | "faces" | "done";

/** What to tell the user right now. The app turns these into words. */
export type CornerHint =
  | "find-corner"
  | "center"
  | "closer"
  | "back"
  | "straighten"
  | "hold-still"
  | "press-space"
  | "turn-over"
  | "same-corner"
  | "wrong-corner"
  | "show-face"
  | "show-face-top"
  | "done"
  | "rescan";

export interface CornerFrameReport {
  step: CornerStep;
  state: CaptureState;
  countdown: number | null;
  /** True on the frame a picture is taken. */
  captured: boolean;
  /** True if lined up and still. */
  aligned: boolean;
  /** Corner steps: the 7 corner points found, if any. */
  corner: Point[] | null;
  /** Extra step: the face found, if any. */
  pose: GridPose | null;
  hint: CornerHint;
  /** Extra step: the face to show, and its center's color. */
  askFace: Face | null;
  askColor: StickerColor | null;
  /** Faces step: the color of the side that goes at the top. */
  askTopColor: StickerColor | null;
  /** True once we've switched to faces straight on because of too little light. */
  lowLight: boolean;
  /** Faces step: how many faces are done so far (of 6). */
  facesDone: number;
  /**
   * Second picture: the color for each face of the hexagon, as [top, lower
   * right, lower left], so the user knows which corner to show and how. Null
   * for cubes with unknown colors.
   */
  wantColors: [StickerColor, StickerColor, StickerColor] | null;
  /** On the frame a picture is taken: the colors read (27 for a corner, 9 for a face). */
  colors: Lab[] | null;
  /** The lighting coach's tip, if the light is a problem (light.ts). */
  light: LightAdvice | null;
}

export interface CornerSessionOptions {
  /** True if the camera picture is flipped left to right (from calibration). */
  mirrored: boolean | "unknown";
  knownColors?: Readonly<Record<Face, Lab>> | null;
  mode?: CaptureMode;
  /** For testing: always ask for one extra face picture, even when sure. */
  alwaysAskExtra?: boolean;
  /**
   * The cube being scanned (M4): its color layout names the colors we ask for. Pass its
   * colors as `knownColors` too. The standard cube if not given.
   */
  profile?: CubeProfile;
  /**
   * "faces" starts with the six faces straight on (the "Six sides" choice): the
   * same steps as the switch for low light, asking for each side by its usual
   * color. Needs knownColors. The default starts with two corners.
   */
  start?: "corners" | "faces";
  /**
   * Marking mode (PLAN.md 5.8): the color (as measured) whose stickers have dots on them.
   * Then we look for the dots in the corner pictures.
   */
  markedColor?: Lab | null;
  /**
   * Quick check (PLAN.md 5.10): one picture of the side facing the camera (the user's
   * B side), asked for by its color and the color on top of it. Then the scan is done;
   * the picture is in `faceShots.B`. Needs knownColors.
   */
  checkFace?: { color: StickerColor; topColor: StickerColor } | null;
}

/** Lowest grid score that can count as a face. */
const MIN_SCORE = 0.28;
/** Lined up: the corner points are this close to the guide's (share of an edge). */
export const CORNER_START = 0.15;
/** Once lined up, it stays lined up up to this far off (so the signal doesn't flicker). */
export const CORNER_KEEP = 0.22;
/** The square guide for an extra face picture, as a share of the picture's short side. */
export const EXTRA_SHARE = 0.75;
/** Most extra pictures we ask for. After that we go with the best answer. */
const MAX_EXTRAS = 3;
/** Most a sticker's color may change between frames and still count as still. */
const MAX_CHANGE = 0.06;
/** How far colors may drift from where a countdown started (average, one sticker). */
const FACE_DRIFT = 0.06;
const STICKER_DRIFT = 0.2;
/** Two faces are the same if their stickers differ by less than this on average. */
const SAME_FACE = 0.05;
/** How fast the brightening follows the light (share per frame). */
const GAIN_SPEED = 0.1;
/**
 * A face in a corner picture is too dark when even its brightest sticker is
 * below this. Measured on the owner's scans: the top face of a corner lit
 * mostly from the front (a screen, a window) reached only 0.64 to 0.73, and
 * its colors were wrong as well as dark; every face of the good scans
 * reached at least 0.86.
 */
const DARK_BRIGHTEST = 0.8;
/** The order to ask for faces in low light: the four sides, then top and bottom. */
/** The order "Six sides" (and low light) asks for the faces in. */
export const FACE_ORDER: readonly Face[] = ["F", "R", "B", "L", "U", "D"];

/** True if a face read from a corner picture got too little light to read well. */
export function tooDark(face: readonly (Lab | null)[]): boolean {
  const seen = face.filter((c): c is Lab => c !== null);
  return seen.length === 0 || Math.max(...seen.map((c) => c[0])) < DARK_BRIGHTEST;
}

/** One frame's reading of a corner view. */
interface CornerFrame {
  normal: Lab[];
  flipped: Lab[];
  glare: number[];
  /** Marking mode: each sticker's dot share, both ways. */
  normalMarks?: number[];
  flippedMarks?: number[];
}

/** The middle dot share of each sticker over a picture's frames. */
function middleShares(frames: readonly number[][], size: number): number[] {
  return Array.from({ length: size }, (_, i) => {
    const v = frames.map((f) => f[i] ?? 0).sort((a, b) => a - b);
    return v[Math.floor(v.length / 2)] ?? 0;
  });
}

/** One frame's reading of a face held straight on (camera order). */
interface FaceFrame {
  colors: Lab[];
  glare: number[];
}

/** The 3 ways of naming the same corner's points (a third of a turn apart). */
const RELABEL = [
  [0, 1, 2, 3, 4, 5, 6],
  [0, 3, 4, 5, 6, 1, 2],
  [0, 5, 6, 1, 2, 3, 4],
];

const average = (p: readonly Lab[], q: readonly Lab[]) =>
  p.reduce((sum, c, i) => sum + colorDistance(c, q[i]!), 0) / p.length;
const most = (p: readonly Lab[], q: readonly Lab[]) =>
  Math.max(...p.map((c, i) => colorDistance(c, q[i]!)));

const turned = <T>(f: readonly T[]): T[] => [6, 3, 0, 7, 4, 1, 8, 5, 2].map((i) => f[i]!);

/**
 * True if two faces show the same stickers, however the face was turned
 * (centers aside). A change in brightness (the camera's exposure, our own
 * brightening) scales every color by the same amount, so we undo that first.
 */
function sameFace(a: readonly Lab[], b: readonly Lab[]): boolean {
  let g = [...a];
  for (let k = 0; k < 4; k++, g = turned(g)) {
    let dot = 0;
    let self = 0;
    g.forEach((c, i) => {
      if (i === 4) return;
      dot += c[0] * b[i]![0] + c[1] * b[i]![1] + c[2] * b[i]![2];
      self += c[0] ** 2 + c[1] ** 2 + c[2] ** 2;
    });
    const scale = Math.min(MAX_SCALE, Math.max(1 / MAX_SCALE, self > 0 ? dot / self : 1));
    const d =
      g.reduce((sum, c, i) => {
        if (i === 4) return sum;
        const scaled: Lab = [c[0] * scale, c[1] * scale, c[2] * scale];
        return sum + colorDistance(scaled, b[i]!);
      }, 0) / 8;
    if (d < SAME_FACE) return true;
  }
  return false;
}

/** Most brightness change we undo when comparing faces. */
const MAX_SCALE = 1.6;

const faces3 = <T>(c: readonly T[]) => [c.slice(0, 9), c.slice(9, 18), c.slice(18, 27)];

/** The combined reading of the frames gathered for one picture (shiny stickers left out). */
function combine(frames: readonly { glare: number[] }[], pick: (i: number) => Lab[], size: number) {
  return Array.from({ length: size }, (_, i) => {
    const shiny = frames.filter((f) => f.glare[i]! > GLARE_LIMIT).length > frames.length / 2;
    return shiny ? null : medianLab(pick(i));
  });
}

function bounds(points: readonly Point[], grow: number, image: LabImage): Box {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  const x = Math.max(0, Math.min(...xs) - w * grow);
  const y = Math.max(0, Math.min(...ys) - h * grow);
  return {
    x,
    y,
    width: Math.min(image.width, Math.max(...xs) + w * grow) - x,
    height: Math.min(image.height, Math.max(...ys) + h * grow) - y,
  };
}

export class CornerScanSession {
  /** The scanned cube's color layout (standard unless a profile was given). */
  private get scheme() {
    return (this.options.profile ?? DEFAULT_PROFILE).scheme;
  }

  private readonly options: CornerSessionOptions;
  private readonly gate: CaptureGate<CornerFrame | FaceFrame>;
  step: CornerStep = "first";
  private previous: CornerFit | null = null;
  private previousPose: GridPose | null = null;
  private last: Lab[] | null = null;
  readonly corners: CornerReading[] = [];
  private firstFaces: Lab[][] = [];
  readonly extras: ExtraReading[] = [];
  private assembled: TwoCornerResult | null = null;
  askFace: Face | null = null;
  askColor: StickerColor | null = null;
  wantColors: [StickerColor, StickerColor, StickerColor] | null = null;
  askTopColor: StickerColor | null = null;
  /** True once we've switched to faces straight on (too little light). */
  lowLight = false;
  /** Low light: each face's center color, from the first corner. */
  private allColors: Record<Face, StickerColor> | null = null;
  private faceQueue: Face[] = [];
  readonly faceShots: Partial<Record<Face, (Lab | null)[]>> = {};
  /** How much the last picture was brightened (1 = not at all). */
  gain = 1;
  private gainSet = false;

  constructor(options: CornerSessionOptions) {
    this.options = options;
    this.gate = new CaptureGate(options.mode ?? "auto");
    if (options.checkFace) {
      if (!options.knownColors) throw new Error("A quick check needs the cube's colors.");
      this.step = "faces";
      this.faceQueue = ["B"];
      this.askFace = "B";
      this.askColor = options.checkFace.color;
      this.askTopColor = options.checkFace.topColor;
      this.gate.reset();
    } else if (options.start === "faces") {
      if (!options.knownColors) throw new Error("Six sides needs the usual colors.");
      // No corner picture to learn the hold from: ask for each side by its usual color.
      this.allColors = { ...this.scheme };
      this.step = "faces";
      this.faceQueue = [...FACE_ORDER];
      this.askNextFace();
    }
  }

  get mode(): CaptureMode {
    return this.gate.mode;
  }

  set mode(mode: CaptureMode) {
    this.gate.mode = mode;
  }

  /** Manual mode: the user pressed Space. False if nothing is lined up. */
  requestCapture(): boolean {
    return this.gate.request();
  }

  result(): TwoCornerResult | null {
    return this.assembled;
  }

  /**
   * What this scan measured, as plain numbers (no pictures), so a scan that
   * went wrong can be replayed exactly in a test.
   */
  data(): object {
    const round = (c: Lab | null) => (c ? c.map((v) => Math.round(v * 10000) / 10000) : null);
    const reading = (r: readonly (Lab | null)[]) => r.map(round);
    return {
      version: 1,
      mirrored: this.options.mirrored,
      corners: this.corners.map((c) => ({
        normal: reading(c.normal),
        flipped: reading(c.flipped),
        ...(c.normalMarks && c.flippedMarks
          ? {
              normalMarks: c.normalMarks.map((m) => Math.round((m ?? 0) * 1000) / 1000),
              flippedMarks: c.flippedMarks.map((m) => Math.round((m ?? 0) * 1000) / 1000),
            }
          : {}),
      })),
      extras: this.extras.map((e) => ({ face: e.face, samples: reading(e.samples) })),
      lowLight: this.lowLight,
      faces: Object.fromEntries(Object.entries(this.faceShots).map(([f, r]) => [f, reading(r)])),
      gain: Math.round(this.gain * 1000) / 1000,
    };
  }

  private coach = new LightCoach();
  private light: LightAdvice | null = null;

  private brighten(image: LabImage, area: Box) {
    // The coach looks first, at the picture as the camera gave it.
    this.light = this.coach.look(image, area);
    const wanted = exposureGain(image, area);
    this.gain = this.gainSet ? this.gain * (1 - GAIN_SPEED) + wanted * GAIN_SPEED : wanted;
    this.gainSet = true;
    applyGain(image, area, Math.abs(this.gain - 1) < 0.02 ? 1 : this.gain);
  }

  /** Reads one frame. `time` is when it was taken, in milliseconds. */
  frame(image: LabImage, time: number): CornerFrameReport {
    if (this.step === "done") return this.report("done", null, null, null, false);
    if (this.step === "extra" || this.step === "faces") return this.extraFrame(image, time);
    return this.cornerFrame(image, time);
  }

  private cornerFrame(image: LabImage, time: number): CornerFrameReport {
    const guide = cornerTemplate(image.width, image.height);
    this.brighten(image, bounds(guide, 0.3, image));
    const fit = fitCorner(image, { template: guide, previous: this.previous });
    if (!fit || fit.score < CORNER_FOUND) {
      this.previous = null;
      this.last = null;
      return this.fromGate({ kind: "off", found: false }, time, null, null, false);
    }
    this.previous = fit;
    const marking = Boolean(this.options.markedColor);
    const normal = sampleCorner(image, fit, false, marking);
    const flipped = sampleCorner(image, fit, true, marking);
    const reading: CornerFrame = {
      normal: normal.map((s) => s.color),
      flipped: flipped.map((s) => s.color),
      glare: normal.map((s) => s.glare),
      ...(marking
        ? {
            normalMarks: normal.map((s) => s.mark ?? 0),
            flippedMarks: flipped.map((s) => s.mark ?? 0),
          }
        : {}),
    };
    const still = this.last !== null && most(reading.normal, this.last) <= MAX_CHANGE;
    this.last = reading.normal;

    // How far from the guide, however the corner's faces are named.
    const reference = fit.inverted ? upsideDown(guide) : guide;
    const error = Math.min(
      ...RELABEL.map((m) =>
        pointError(
          m.map((i) => fit.points[i]!),
          reference,
        ),
      ),
    );
    const limit = this.gate.holding ? CORNER_KEEP : CORNER_START;
    if (!still || error > limit) {
      const advice = error <= limit ? "hold-still" : cornerAdvice(fit.points, reference);
      return this.fromGate({ kind: "off", found: true }, time, fit.points, null, false, advice);
    }

    const first = this.gate.first as CornerFrame | null;
    const restart =
      first !== null &&
      (average(first.normal, reading.normal) > FACE_DRIFT ||
        most(first.normal, reading.normal) > STICKER_DRIFT);
    // The second picture must be the opposite corner: no face in common with the first.
    const shared =
      this.step === "second"
        ? faces3(reading.normal).filter((f) => this.firstFaces.some((g) => sameFace(f, g))).length
        : 0;
    const repeat = shared > 0;
    return this.fromGate(
      { kind: "aligned", reading, repeat, restart },
      time,
      fit.points,
      null,
      true,
      shared === 3 ? "same-corner" : repeat ? "wrong-corner" : undefined,
    );
  }

  private extraFrame(image: LabImage, time: number): CornerFrameReport {
    const short = Math.min(image.width, image.height);
    const side = short * EXTRA_SHARE;
    const target: Box = {
      x: (image.width - side) / 2,
      y: (image.height - side) / 2,
      width: side,
      height: side,
    };
    const area = bounds(
      [
        { x: target.x, y: target.y },
        { x: target.x + side, y: target.y + side },
      ],
      0.2,
      image,
    );
    this.brighten(image, area);
    const targetPose: GridPose = {
      cx: image.width / 2,
      cy: image.height / 2,
      size: side,
      aspect: 1,
      angle: 0,
    };
    const fit = fitGrid(image, {
      box: area,
      previous: this.previousPose,
      hints: [targetPose],
      prior: (pose) => 0.15 * alignment(pose, target),
    });
    if (!fit || fit.score < MIN_SCORE) {
      this.previousPose = null;
      this.last = null;
      return this.fromGate({ kind: "off", found: false }, time, null, null, false);
    }
    this.previousPose = fit.pose;
    const samples = sampleStickers(image, fit.pose);
    const reading: FaceFrame = {
      colors: samples.map((s) => s.color),
      glare: samples.map((s) => s.glare),
    };
    const still =
      this.last !== null && this.last.length === 9 && most(reading.colors, this.last) <= MAX_CHANGE;
    this.last = reading.colors;
    const overlap = alignment(fit.pose, target);
    const needed = this.gate.holding ? KEEP_ALIGNMENT : MIN_ALIGNMENT;
    if (!still || overlap < needed || !facesCamera(fit.pose)) {
      const advice = alignmentAdvice(fit.pose, target) ?? "hold-still";
      return this.fromGate({ kind: "off", found: true }, time, null, fit.pose, false, advice);
    }
    const first = this.gate.first as FaceFrame | null;
    const restart =
      first !== null &&
      (average(first.colors, reading.colors) > FACE_DRIFT ||
        most(first.colors, reading.colors) > STICKER_DRIFT);
    return this.fromGate(
      { kind: "aligned", reading, repeat: false, restart },
      time,
      null,
      fit.pose,
      true,
    );
  }

  private fromGate(
    input: Parameters<CaptureGate<CornerFrame | FaceFrame>["frame"]>[0],
    time: number,
    corner: Point[] | null,
    pose: GridPose | null,
    aligned: boolean,
    advice?: CornerHint,
  ): CornerFrameReport {
    const out = this.gate.frame(input, time);
    if (out.taken) {
      const colors = this.take(out.taken);
      const report = this.report(this.step === "done" ? "done" : "wait", corner, pose, null, true);
      return { ...report, captured: true, colors };
    }
    let hint: CornerHint | null = null;
    if (out.state === "countdown" || out.state === "capturing") hint = "hold-still";
    else if (out.state === "ready") hint = "press-space";
    else if (out.waitingForChange) hint = null;
    else if (advice) hint = advice;
    else if (out.state === "adjust") hint = "hold-still";
    return { ...this.report(out.state, corner, pose, hint, aligned), countdown: out.countdown };
  }

  /** Stores a picture, and returns its colors (for showing). */
  private take(frames: (CornerFrame | FaceFrame)[]): Lab[] {
    if (this.step === "first" || this.step === "second") {
      const corner = frames as CornerFrame[];
      const normal = combine(corner, (i) => corner.map((f) => f.normal[i]!), 27);
      const flipped = combine(corner, (i) => corner.map((f) => f.flipped[i]!), 27);
      const marked = corner.every((f) => f.normalMarks && f.flippedMarks);
      this.corners.push({
        normal,
        flipped,
        ...(marked
          ? {
              normalMarks: middleShares(
                corner.map((f) => f.normalMarks!),
                27,
              ),
              flippedMarks: middleShares(
                corner.map((f) => f.flippedMarks!),
                27,
              ),
            }
          : {}),
      });
      // Too little light on any face (a corner's top gets none from a screen):
      // switch to showing each face straight on, toward the light.
      const seen = this.options.mirrored === true ? flipped : normal;
      if (this.options.knownColors && faces3(seen).some((f) => tooDark(f))) {
        this.switchToFaces(corner);
        return normal.map((c, i) => c ?? corner[0]!.normal[i]!);
      }
      if (this.step === "first") {
        this.firstFaces = faces3(normal.map((c, i) => c ?? corner[0]!.normal[i]!));
        this.wantColors = this.lettersFor(corner);
        this.step = "second";
        this.previous = null;
        return this.firstFaces.flat();
      }
      this.assemble();
      return normal.map((c, i) => c ?? corner[0]!.normal[i]!);
    }
    const face = frames as FaceFrame[];
    const samples = combine(face, (i) => face.map((f) => f.colors[i]!), 9);
    if (this.step === "faces") {
      this.faceShots[this.askFace!] = samples;
      this.faceQueue.shift();
      if (this.options.checkFace) this.finishCheck();
      else if (this.faceQueue.length > 0) this.askNextFace();
      else this.assembleFaces();
      return samples.map((c, i) => c ?? face[0]!.colors[i]!);
    }
    this.extras.push({ face: this.askFace!, samples });
    this.assemble();
    return samples.map((c, i) => c ?? face[0]!.colors[i]!);
  }

  /** The guide colors for the second picture, from the first picture's centers. */
  private lettersFor(frames: CornerFrame[]): [StickerColor, StickerColor, StickerColor] | null {
    const known = this.options.knownColors;
    if (!known) return null;
    // A camera that flips the picture shows the corner's colors going round the other way.
    // Unknown counts as not flipped: raw camera pictures almost never are.
    const pick = (f: CornerFrame) => (this.options.mirrored === true ? f.flipped : f.normal);
    const centers = [4, 13, 22].map((i) => medianLab(frames.map((f) => pick(f)[i]!)));
    return secondCornerColors(centers as [Lab, Lab, Lab], known, this.scheme);
  }

  /** Too little light: ask for all six faces straight on, by their centers' colors. */
  private switchToFaces(frames: CornerFrame[]) {
    const pick = (f: CornerFrame) => (this.options.mirrored === true ? f.flipped : f.normal);
    // The colors come from the first corner (a later corner is turned a way we don't know yet).
    const first = this.corners[0]!;
    const fromFirst = this.corners.length === 1;
    const centers = [4, 13, 22].map((i) =>
      fromFirst
        ? medianLab(frames.map((f) => pick(f)[i]!))
        : ((this.options.mirrored === true ? first.flipped : first.normal)[i] ??
          medianLab(frames.map((f) => pick(f)[i]!))),
    ) as [Lab, Lab, Lab];
    this.allColors = heldColors(centers, this.options.knownColors!, this.scheme);
    this.lowLight = true;
    this.step = "faces";
    this.faceQueue = [...FACE_ORDER];
    this.askNextFace();
  }

  private askNextFace() {
    const face = this.faceQueue[0]!;
    this.askFace = face;
    this.askColor = this.allColors![face];
    this.askTopColor = this.allColors![TOP_NEIGHBOR[face]];
    this.previousPose = null;
    this.last = null;
    this.gate.reset();
  }

  /** A quick check has its one picture: done (nothing to put together). */
  private finishCheck() {
    this.step = "done";
    this.askFace = null;
    this.askColor = null;
    this.askTopColor = null;
  }

  private assembleFaces() {
    const faces = Object.fromEntries(
      FACE_ORDER.map((f) => [f, this.faceShots[f] ?? new Array<Lab | null>(9).fill(null)]),
    ) as Record<Face, (Lab | null)[]>;
    this.assembled = assembleSixFaces({
      faces,
      mirrored: this.options.mirrored,
      knownColors: this.options.knownColors ?? null,
    });
    this.step = "done";
    this.askFace = null;
    this.askColor = null;
    this.askTopColor = null;
  }

  private assemble() {
    const result = assembleTwoCorners({
      corners: [this.corners[0]!, this.corners[1]!],
      extras: this.extras,
      mirrored: this.options.mirrored,
      knownColors: this.options.knownColors ?? null,
      markedColor: this.options.markedColor ?? null,
    });
    this.assembled = result;
    // Testing: ask for one extra face even when sure (the face that fits worst).
    const forced =
      result.ok && this.options.alwaysAskExtra === true && this.extras.length === 0
        ? worstFace(result, [])
        : null;
    const ask = result.ok && result.unsure ? result.askFace : null;
    if (result.ok && (forced ?? ask) && this.extras.length < MAX_EXTRAS) {
      this.step = "extra";
      this.askFace = (forced ?? ask)!;
      this.askColor = nameWithProfile(result.faceColors, this.options.profile).names[this.askFace];
      this.previousPose = null;
      this.last = null;
      this.gate.reset();
      return;
    }
    this.step = "done";
    this.askFace = null;
    this.askColor = null;
  }

  private report(
    state: CaptureState,
    corner: Point[] | null,
    pose: GridPose | null,
    hint: CornerHint | null,
    aligned: boolean,
  ): CornerFrameReport {
    let finalHint: CornerHint;
    if (this.step === "done") finalHint = this.assembled?.ok ? "done" : "rescan";
    else if (hint) finalHint = hint;
    else if (this.step === "first") finalHint = "find-corner";
    else if (this.step === "second") finalHint = "turn-over";
    else if (this.step === "faces") finalHint = "show-face-top";
    else finalHint = "show-face";
    return {
      step: this.step,
      state,
      countdown: null,
      captured: false,
      aligned,
      corner,
      pose,
      hint: finalHint,
      askFace: this.askFace,
      askColor: this.askColor,
      askTopColor: this.askTopColor,
      lowLight: this.lowLight,
      facesDone: Object.keys(this.faceShots).length,
      wantColors: this.step === "second" ? this.wantColors : null,
      colors: null,
      light: this.step === "done" ? null : this.light,
    };
  }
}

/** What to fix so a corner lines up with the guide, most important first. */
function cornerAdvice(found: readonly Point[], guide: readonly Point[]): CornerHint {
  const edge = Math.hypot(guide[2]!.x - guide[0]!.x, guide[2]!.y - guide[0]!.y);
  const c = found[0]!;
  const g = guide[0]!;
  if (Math.hypot(c.x - g.x, c.y - g.y) > 0.12 * edge) return "center";
  const reach = (p: readonly Point[]) =>
    p.slice(1).reduce((s, q) => s + Math.hypot(q.x - p[0]!.x, q.y - p[0]!.y), 0) / 6;
  const ratio = reach(found) / reach(guide);
  if (ratio < 0.88) return "closer";
  if (ratio > 1.12) return "back";
  return "straighten";
}
