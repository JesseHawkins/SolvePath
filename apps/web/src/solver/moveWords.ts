/**
 * Plain words for a move (spec 5.3: "Turn the right side up, away from you"), worked
 * out from the move's turn (its axis and which way), not typed in per move.
 */
import { moveTurn, type Move } from "@solvepath/cube-core";

/** Which way a layer goes, as the user sees it (front toward them). */
export type MoveWay = "up" | "down" | "left" | "right" | "clockwise" | "counterclockwise" | "twice";

export function moveWay(move: Move): MoveWay {
  const { axis, quarterTurnsCcw } = moveTurn(move);
  if (quarterTurnsCcw === 2) return "twice";
  // A quarter turn counterclockwise about +x takes the front down; about +y, the front
  // to the right; about +z (toward the user), the top to the left.
  const ccw = quarterTurnsCcw === 1;
  if (axis === 0) return ccw ? "down" : "up";
  if (axis === 1) return ccw ? "right" : "left";
  return ccw ? "counterclockwise" : "clockwise";
}
