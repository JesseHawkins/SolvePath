/**
 * Back on the Solve page after a rescan (spec 5.3): compare the real cube with the
 * plan, then set the saved cube and follow-along to match, before the page draws.
 *
 * - On track: nothing changes.
 * - Ahead or behind: jump to the step the cube is at.
 * - A small mistake: the cube is shown as it really is, and the plan gets a "Fix the
 *   mix-up" step first, then carries on.
 * - Anything else: the real cube is loaded, ready for a new plan (Solve it).
 */
import {
  applyMoves,
  formatAlg,
  invertMoves,
  parseAlg,
  solvedState,
  type Move,
} from "@solvepath/cube-core";
import { compareRescan } from "@solvepath/solvers";
import { planFrom, stepsOf } from "./follow";
import { useRescanInbox, type RescanReading } from "./rescanInbox";
import { useSavedCube } from "./savedCube";

export type RescanView = { sure: boolean } & (
  | { kind: "on-track" }
  | { kind: "ahead" | "behind"; count: number }
  | { kind: "mistake"; count: number; wrongWay: Move | null; realSetup: string }
  | { kind: "different" }
);

/** Readings already handled, so a page drawn twice handles each one once. */
const handled = new Map<string, RescanView | null>();

/**
 * Handles the waiting rescan reading, if any (once per reading), and says what it found.
 * The page clears the inbox once it has shown the answer.
 */
export function arriveFromRescan(): RescanView | null {
  const reading = useRescanInbox.getState().reading;
  if (!reading) return null;
  if (handled.has(reading.id)) return handled.get(reading.id)!;
  const view = handle(reading);
  handled.set(reading.id, view);
  return view;
}

function handle(reading: RescanReading): RescanView | null {
  const saved = useSavedCube.getState();
  const sure = reading.sure;
  let realMoves: Move[];
  try {
    realMoves = parseAlg(reading.setup);
  } catch {
    return null;
  }
  const follow = saved.follow;
  if (!follow) {
    saved.loadScan(reading.setup);
    return { kind: "different", sure };
  }
  const startMoves = parseAlg(follow.start);
  const start = applyMoves(solvedState(), startMoves);
  const steps = stepsOf(follow.plan).map((s) => s.move);
  const real = applyMoves(solvedState(), realMoves);
  const result = compareRescan(start, steps, follow.cursor, real);

  if (result.kind === "on-track") return { kind: "on-track", sure };
  if (result.kind === "moved") {
    saved.setMoves([...startMoves, ...steps.slice(0, result.cursor)]);
    saved.setCursor(result.cursor);
    const count = Math.abs(result.cursor - result.from);
    return { kind: result.cursor > result.from ? "ahead" : "behind", count, sure };
  }
  if (result.kind === "mistake") {
    // The real cube, held the way the step expects: the step, with the fix undone.
    const held = [...startMoves, ...steps.slice(0, result.cursor), ...invertMoves(result.fix)];
    const heldStart = applyMoves(solvedState(), held);
    const plan = planFrom(follow.plan, result.cursor, heldStart, {
      kind: "fix",
      moves: result.fix,
      algIds: [],
    });
    saved.setMoves(held);
    saved.setFollow({ start: formatAlg(held), plan, cursor: 0 });
    return {
      kind: "mistake",
      count: result.fix.length,
      wrongWay: result.wrongWay,
      realSetup: reading.setup,
      sure,
    };
  }
  saved.loadScan(reading.setup);
  return { kind: "different", sure };
}
