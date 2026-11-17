/**
 * When to take a picture (PLAN.md 5.5). The same rules for every kind of
 * scan view, so they look and feel the same:
 *
 * - Automatic: once the cube is lined up, still, and showing something new,
 *   a 3-2-1 countdown runs (half a second each). Moving out of line stops
 *   it. The readings over the countdown are combined.
 * - Manual: once lined up, the user presses Space (or a button), and we read
 *   a few more frames.
 * - A bad frame or two in the middle of a countdown is forgiven (the finder
 *   wobbles a little even on a still cube).
 * - After each picture the cube has to leave the guide before the next one.
 */
export type CaptureMode = "auto" | "manual";

/**
 * Where the capture is right now:
 * - "searching": nothing found.
 * - "adjust": found, but not lined up or not still.
 * - "wait": lined up, but it's what we just took (or already have).
 * - "ready": lined up and new. Manual mode waits for the user here.
 * - "countdown": automatic mode is counting down.
 * - "capturing": manual mode is reading a few frames after the key press.
 * - "done": nothing more to take.
 */
export type CaptureState =
  "searching" | "adjust" | "wait" | "ready" | "countdown" | "capturing" | "done";

/** Each countdown number lasts this long. */
export const COUNTDOWN_STEP_MS = 500;
export const COUNTDOWN_STEPS = 3;
/** In manual mode, how many lined-up frames we read after the key press. */
const MANUAL_FRAMES = 3;
/** The countdown survives this many bad frames in a row. */
const GRACE_FRAMES = 2;
/** After a capture, the cube must be out of line this many frames in a row before the next one. */
const RELEASE_FRAMES = 3;

export type GateFrame<T> =
  | { kind: "off"; found: boolean }
  /** `repeat`: lined up, but showing something we already have. `restart`: it drifted to something else. */
  | { kind: "aligned"; reading: T; repeat: boolean; restart: boolean };

export interface GateResult<T> {
  state: CaptureState;
  /** 3, 2, or 1 during the countdown. */
  countdown: number | null;
  /** The readings gathered for a picture, on the frame it's taken. */
  taken: T[] | null;
  /** True right after a picture, until the cube has left the guide. */
  waitingForChange: boolean;
}

export class CaptureGate<T> {
  mode: CaptureMode;
  private gathering: T[] = [];
  private countdownStart: number | null = null;
  private badFrames = 0;
  private requested = false;
  private waiting = false;
  private offFrames = 0;
  private lastState: CaptureState = "searching";
  private lastCountdown: number | null = null;

  constructor(mode: CaptureMode) {
    this.mode = mode;
  }

  /** True while a countdown or manual capture is under way (use the looser "keep lined up" limit). */
  get holding(): boolean {
    return this.countdownStart !== null || this.requested || this.lastState === "ready";
  }

  /** The first reading of the picture being gathered (to check it hasn't drifted). */
  get first(): T | null {
    return this.gathering[0] ?? null;
  }

  /** Manual mode: the user pressed Space. False if nothing is lined up yet. */
  request(): boolean {
    if (this.lastState !== "ready") return false;
    this.requested = true;
    this.gathering = [];
    return true;
  }

  /** Starts over for the next picture (like after a step change). */
  reset(): void {
    this.cancel();
    this.waiting = false;
    this.offFrames = 0;
    this.lastState = "searching";
  }

  frame(input: GateFrame<T>, time: number): GateResult<T> {
    if (input.kind === "off") return this.off(input.found ? "adjust" : "searching");

    this.offFrames = 0;
    this.badFrames = 0;
    if (input.restart) this.cancel();
    if (this.waiting || input.repeat) {
      this.cancel();
      return this.result("wait");
    }
    if (this.mode === "manual") {
      if (!this.requested) return this.result("ready");
      this.gathering.push(input.reading);
      if (this.gathering.length >= MANUAL_FRAMES) return this.take();
      return this.result("capturing");
    }
    this.countdownStart ??= time;
    this.gathering.push(input.reading);
    const elapsed = time - this.countdownStart;
    if (elapsed >= COUNTDOWN_STEP_MS * COUNTDOWN_STEPS) return this.take();
    return this.result("countdown", COUNTDOWN_STEPS - Math.floor(elapsed / COUNTDOWN_STEP_MS));
  }

  private off(state: "searching" | "adjust"): GateResult<T> {
    this.offFrames++;
    if (this.offFrames >= RELEASE_FRAMES) this.waiting = false;
    if (this.countdownStart !== null || this.requested) {
      this.badFrames++;
      if (this.badFrames <= GRACE_FRAMES) {
        return this.countdownStart !== null
          ? this.result("countdown", this.lastCountdown)
          : this.result("capturing");
      }
      this.cancel();
    }
    return this.result(state);
  }

  private take(): GateResult<T> {
    const taken = this.gathering;
    this.cancel();
    this.waiting = true;
    this.offFrames = 0;
    return { ...this.result("wait"), taken };
  }

  private cancel() {
    this.countdownStart = null;
    this.requested = false;
    this.gathering = [];
    this.badFrames = 0;
  }

  private result(state: CaptureState, countdown: number | null = null): GateResult<T> {
    this.lastState = state;
    this.lastCountdown = countdown;
    return { state, countdown, taken: null, waitingForChange: this.waiting };
  }
}
