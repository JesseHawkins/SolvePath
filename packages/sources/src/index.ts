/**
 * @solvepath/sources (spec 5.3, PLAN.md 12 M5)
 *
 * Where the app learns about the real cube:
 * - a `StateSource` says what the whole cube looks like right now (a camera scan,
 *   typing it in, or the virtual cube);
 * - a `MoveSource` reports turns as they happen (the virtual cube now; a Bluetooth
 *   smart cube later, see README.md).
 *
 * Every state is handed over as moves from a solved cube (Rule 3), never as stickers.
 */
export * from "./types";
export * from "./moves";
export * from "./smartcube";
