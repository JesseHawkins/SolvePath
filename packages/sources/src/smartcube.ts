/**
 * Bluetooth smart cubes: hooks only (spec 5.3). No vendor Bluetooth code is in this
 * build. The feature flag is off, and the stub says so; README.md says how to add one.
 */
import { MoveFeed } from "./moves";
import type { StateReading, StateSource } from "./types";

/** Smart cubes are switched off until a driver is written (README.md). */
export const SMART_CUBE_ENABLED = false;

/** What a smart cube driver has to do (beyond reporting turns, which `MoveFeed` handles). */
export interface SmartCubeDriver {
  /** Asks the browser for the cube (Web Bluetooth needs a button press for this). */
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  /** The cube's own idea of its state, if it has one, as moves from solved. */
  readState(): Promise<StateReading | null>;
  /** Turns the driver reports, as they happen. */
  readonly moves: MoveFeed;
}

/** The stand-in for a smart cube: never available, and says why. */
export class SmartCubeStub implements StateSource, SmartCubeDriver {
  readonly kind = "smart-cube" as const;
  readonly moves = new MoveFeed("smart-cube");

  available(): boolean {
    return SMART_CUBE_ENABLED;
  }

  connect(): Promise<void> {
    return Promise.reject(new Error("Smart cubes aren't supported yet."));
  }

  disconnect(): Promise<void> {
    return Promise.resolve();
  }

  read(): Promise<StateReading | null> {
    return Promise.resolve(null);
  }

  readState(): Promise<StateReading | null> {
    return Promise.resolve(null);
  }
}
