/**
 * "Next move?" (spec 5.7): a cube partway through a lesson's stage, and four moves to
 * pick from. The right one is the move the app's method makes next; the others are
 * real moves that aren't it.
 */
import {
  applyMoves,
  formatAlg,
  solvedState,
  type CubeState,
  type Move,
} from "@solvepath/cube-core";
import { moveCount } from "@solvepath/solvers";
import { methodStages, type DrillMethod } from "./drills";
import { pick, shuffle } from "./random";

export interface QuizQuestion {
  method: DrillMethod;
  stage: string;
  /** The cube before the move (in the user's frame, held the way the method holds it). */
  state: CubeState;
  answer: Move;
  /** Four moves, the answer among them. */
  choices: Move[];
}

const FACE_TURNS = ["U", "R", "F", "D", "L", "B"] as const;
const isRotation = (m: Move) => m.family === "x" || m.family === "y" || m.family === "z";
const same = (a: Move, b: Move) => a.family === b.family && a.amount === b.amount;

/** Three moves that aren't the answer: the same side the other ways first, then others. */
function wrongMoves(answer: Move, random: () => number): Move[] {
  const sameSide = ([1, 2, 3] as const)
    .filter((a) => a !== answer.amount)
    .map((amount) => ({ family: answer.family, amount }));
  const others = shuffle(
    FACE_TURNS.filter((f) => f !== answer.family).map((family) => ({
      family,
      amount: pick([1, 3] as const, random),
    })),
    random,
  );
  return [pick(sameSide, random), ...others.slice(0, 2)];
}

/**
 * A question from a scramble, about one of `stages` (stage kinds), or null if the
 * method has no turns in those stages for this cube (try another scramble).
 */
export function makeQuestion(
  method: DrillMethod,
  stages: readonly string[],
  scramble: readonly Move[],
  random: () => number = Math.random,
): QuizQuestion | null {
  const start = applyMoves(solvedState(), scramble);
  const plan = methodStages(method, start);
  const spots: { stage: string; before: Move[]; move: Move }[] = [];
  const done: Move[] = [];
  for (const stage of plan) {
    for (const move of stage.moves) {
      if (stages.includes(stage.kind) && !isRotation(move) && moveCount([move]) === 1) {
        spots.push({ stage: stage.kind, before: [...done], move });
      }
      done.push(move);
    }
  }
  if (spots.length === 0) return null;
  const spot = pick(spots, random);
  const choices = shuffle([spot.move, ...wrongMoves(spot.move, random)], random);
  if (new Set(choices.map((m) => formatAlg([m]))).size !== 4) return null;
  return {
    method,
    stage: spot.stage,
    state: applyMoves(start, spot.before),
    answer: spot.move,
    choices,
  };
}

export function isRight(question: QuizQuestion, move: Move): boolean {
  return same(question.answer, move);
}
