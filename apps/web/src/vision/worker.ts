/**
 * The vision worker: reads camera frames off the main thread (PLAN.md 5.2).
 *
 * Each frame arrives as an ImageBitmap (moved here, not copied), gets read
 * once, and is closed right away. Nothing is kept or sent anywhere.
 */
import * as Comlink from "comlink";
import {
  CalibrationTracker,
  cornerTemplate,
  CornerScanSession,
  EXTRA_SHARE,
  guideTarget,
  ScanSession,
  searchArea,
  toLab,
  type AssembleResult,
  type Box,
  type CalibrationResult,
  type CaptureMode,
  type CornerFrameReport,
  type CornerSessionOptions,
  type FrameReport,
  type Point,
  type SessionOptions,
  type TwoCornerResult,
} from "@solvepath/vision";

export interface WorkerFrame extends FrameReport {
  kind: "faces";
  /** Picture size the worker saw, for drawing the overlay. */
  width: number;
  height: number;
  /** The target grid the user lines the cube up with. */
  target: Box;
  /** Time spent on this frame, in milliseconds. */
  ms: number;
  result: AssembleResult | null;
}

let canvas: OffscreenCanvas | null = null;
let context: OffscreenCanvasRenderingContext2D | null = null;
/** A two-corner scan frame (PLAN.md 5.5). */
export interface CornerWorkerFrame extends CornerFrameReport {
  kind: "corners";
  width: number;
  height: number;
  /** The hexagon guide: corner points (C, then the rim clockwise from the top). */
  guide: Point[];
  /** The square guide for an extra face picture. */
  extraTarget: Box;
  ms: number;
  result: TwoCornerResult | null;
}

let session: ScanSession | null = null;
let cornerSession: CornerScanSession | null = null;
let calibration: CalibrationTracker | null = null;

function pixels(bitmap: ImageBitmap): ImageData {
  if (!canvas || canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
    canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    context = canvas.getContext("2d", { willReadFrequently: true });
  }
  if (!context) throw new Error("No 2D canvas in this worker.");
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

const api = {
  startScan(options: SessionOptions): void {
    session = new ScanSession(options);
    cornerSession = null;
  },

  startCornerScan(options: CornerSessionOptions): void {
    cornerSession = new CornerScanSession(options);
    session = null;
  },

  setMode(mode: CaptureMode): void {
    if (session) session.mode = mode;
    if (cornerSession) cornerSession.mode = mode;
  },

  /** Manual mode: take the picture now. False if the cube isn't lined up. */
  requestCapture(): boolean {
    return session?.requestCapture() ?? cornerSession?.requestCapture() ?? false;
  },

  /** The last two-corner scan's measured numbers, as JSON text (no pictures). */
  cornerScanData(): string | null {
    return cornerSession ? JSON.stringify(cornerSession.data()) : null;
  },

  /** `time` is when the frame was taken, in milliseconds. */
  cornerFrame(bitmap: ImageBitmap, time: number): CornerWorkerFrame | null {
    const start = performance.now();
    const image = pixels(bitmap);
    if (!cornerSession) return null;
    const report = cornerSession.frame(toLab(image), time);
    return {
      ...report,
      kind: "corners",
      width: image.width,
      height: image.height,
      guide: cornerTemplate(image.width, image.height),
      extraTarget: guideTarget(image.width, image.height, EXTRA_SHARE),
      ms: performance.now() - start,
      result: cornerSession.result(),
    };
  },

  /** `time` is when the frame was taken, in milliseconds. */
  scanFrame(bitmap: ImageBitmap, time: number): WorkerFrame | null {
    const start = performance.now();
    const image = pixels(bitmap);
    if (!session) return null;
    const target = guideTarget(image.width, image.height);
    const lab = toLab(image, searchArea(target));
    const report = session.frame(lab, target, time);
    return {
      ...report,
      kind: "faces",
      width: image.width,
      height: image.height,
      target,
      ms: performance.now() - start,
      result: session.result(),
    };
  },

  startCalibration(): void {
    calibration = new CalibrationTracker();
  },

  calibrationFrame(bitmap: ImageBitmap): void {
    const image = pixels(bitmap);
    calibration?.frame(toLab(image));
  },

  calibrationResult(): CalibrationResult | null {
    return calibration?.result() ?? null;
  },
};

export type VisionApi = typeof api;
Comlink.expose(api);
