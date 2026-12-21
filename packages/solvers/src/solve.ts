/**
 * One way in for every method and goal (PLAN.md 6). Give it the real cube
 * (as scanned, in the user's frame); it gives back a plan whose moves take
 * the cube to the goal.
 */
import { goalById } from "@solvepath/algs";
import {
  applyMoves,
  asSeen,
  cubieFromStickers,
  FACES,
  isIdentity,
  orientationOf,
  parseAlg,
  permutationParity,
  solvedState,
  type CubeState,
  type Face,
} from "@solvepath/cube-core";
import { beginnerStages } from "./beginner";
import { cfopStages } from "./cfop";
import { rouxStages } from "./roux";
import { zzStages } from "./zz";
import { shortestTo } from "./goals";
import {
  makePlan,
  moveCount,
  type GoalId,
  type MethodId,
  type SolvePlan,
  type SolveStage,
} from "./plan";
import { shortestSolution } from "./shortest";

export interface SolveOptions {
  method: MethodId;
  goal?: GoalId;
  /**
   * The face (of the solved cube) the method starts on: the cross for CFOP,
   * the first layer for Beginner. The app passes the face whose color is
   * white. "any" tries all six and keeps the shortest (CFOP only).
   */
  startFace?: Face | "any";
  /** Time for the Shortest search, in milliseconds. */
  timeMs?: number;
}

function patternMoves(goal: GoalId) {
  const id = goal.slice("pattern:".length);
  const found = goalById(id);
  if (!found) throw new Error(`No pattern "${id}"`);
  return { id: found.id, moves: parseAlg(found.moves) };
}

function humanStages(state: CubeState, method: MethodId, face: Face): SolveStage[] {
  if (method === "beginner") return beginnerStages(state, face);
  if (method === "roux") return rouxStages(state, face);
  if (method === "zz") return zzStages(state, face);
  return cfopStages(state, { twoLook: method === "cfop2", crossFace: face });
}

const total = (stages: SolveStage[]) => stages.reduce((n, s) => n + moveCount(s.moves), 0);

/** Can turns alone solve this cube? A twisted corner, a flipped edge or two swapped pieces can't be. */
function solvable(state: CubeState): boolean {
  const c = cubieFromStickers(asSeen(state));
  const sum = (turns: readonly number[]) => turns.reduce((a, b) => a + b, 0);
  return (
    sum(c.co) % 3 === 0 &&
    sum(c.eo) % 2 === 0 &&
    permutationParity(c.cp) === permutationParity(c.ep)
  );
}

export function solve(state: CubeState, options: SolveOptions): SolvePlan {
  if (!solvable(state)) throw new Error("No turns can solve this cube. Check it before solving.");
  const goal = options.goal ?? "solved";
  const method = options.method;

  if (method === "shortest") {
    const seen = asSeen(state);
    const timeMs = options.timeMs ?? 500;
    const stages: SolveStage[] = [{ kind: "hold", moves: [], algIds: [] }];
    if (goal === "solved") {
      stages.push({ kind: "shortest", moves: shortestSolution(seen, { timeMs }), algIds: [] });
    } else {
      const pattern = patternMoves(goal);
      const target = asSeen(applyMoves(solvedState(), pattern.moves));
      stages.push({
        kind: "shortest.pattern",
        moves: shortestTo(seen, target, { timeMs }),
        algIds: [pattern.id],
      });
    }
    return makePlan(method, goal, orientationOf(state), stages);
  }

  const start = options.startFace ?? "U";
  const faces =
    start === "any" && method !== "beginner" ? [...FACES] : [start === "any" ? "U" : start];
  const stages = faces
    .map((f) => humanStages(state, method, f))
    .reduce((a, b) => (total(b) < total(a) ? b : a));
  if (goal !== "solved") {
    const pattern = patternMoves(goal);
    stages.push({ kind: "pattern", moves: pattern.moves, algIds: [pattern.id] });
  }
  const hold = orientationOf(applyMoves(state, stages[0]!.moves));
  return makePlan(method, goal, hold, stages);
}

/** Does `plan` take `state` to its goal? (Used by tests, and by the app as a last check.) */
export function planReachesGoal(state: CubeState, plan: SolvePlan): boolean {
  const end = asSeen(
    applyMoves(
      state,
      plan.stages.flatMap((s) => s.moves),
    ),
  );
  if (plan.goal === "solved") return isIdentity(end);
  const target = asSeen(applyMoves(solvedState(), patternMoves(plan.goal).moves));
  return end.every((v, i) => v === target[i]);
}
