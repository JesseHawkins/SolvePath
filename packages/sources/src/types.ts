import type { Move } from "@solvepath/cube-core";

/** The ways the app can learn about the cube. */
export type SourceKind = "camera" | "manual" | "virtual" | "smart-cube";

/**
 * What a state source found: the cube as moves from a solved one, held the usual way
 * (Rule 3: never as stickers). `sure` is false if the source had doubts (a scan with
 * squares it wasn't sure about), so the app can say "check it".
 */
export interface StateReading {
  source: SourceKind;
  /** Moves from a solved cube to the cube (in the usual hold). */
  setup: readonly Move[];
  sure: boolean;
}

/**
 * Something that can tell the app the whole cube's state. The camera and typing it in
 * are pages the user goes to, so `read` may finish after a trip there and back; it gives
 * null if the user gave up.
 */
export interface StateSource {
  readonly kind: SourceKind;
  /** Whether this source can be used here (a camera, a connected cube). */
  available(): boolean;
  read(): Promise<StateReading | null>;
}

/** One turn from a move source, with when it happened (milliseconds, any fixed start). */
export interface TimedMove {
  move: Move;
  time: number;
}

/** Something that reports turns as they happen. */
export interface MoveSource {
  readonly kind: SourceKind;
  /** Calls `onMove` for each turn from now on. Returns a function that stops it. */
  subscribe(onMove: (move: TimedMove) => void): () => void;
}
