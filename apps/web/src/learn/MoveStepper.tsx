/** Next, Back, and Start again for a list of moves shown on a 3D cube. */
import type { CubeState, Move } from "@solvepath/cube-core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { CubeStore } from "../cube3d/store";
import { moveText } from "../solver/labels";

const button =
  "min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border disabled:opacity-60";
const primary =
  "min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent disabled:opacity-60";

export function useStepper(store: CubeStore, start: CubeState | null, moves: readonly Move[]) {
  // A new list of moves starts again at the first move.
  const [at, setAt] = useState<{ moves: readonly Move[]; index: number }>({ moves, index: 0 });
  const index = at.moves === moves ? at.index : 0;
  const setIndex = (i: number) => setAt({ moves, index: i });
  return {
    index,
    next: moves[index] ?? null,
    forward: () => {
      const move = moves[index];
      if (!move) return;
      store.getState().doMoves([move]);
      setIndex(index + 1);
    },
    back: () => {
      if (index === 0) return;
      store.getState().undo();
      setIndex(index - 1);
    },
    restart: () => {
      if (start) store.getState().setState(start);
      setIndex(0);
    },
  };
}

export function StepperControls({
  stepper,
  count,
}: {
  stepper: ReturnType<typeof useStepper>;
  count: number;
}) {
  const { t } = useTranslation();
  const { index, next } = stepper;
  return (
    <div className="flex flex-col gap-2" data-testid="lesson-stepper">
      <p className="text-sm text-muted" data-testid="lesson-step">
        {index < count
          ? t("learn.lesson.stepOf", { n: index + 1, count })
          : t("learn.lesson.stepDone")}
      </p>
      {next && <p className="font-semibold">{moveText(t, next)}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={stepper.back} disabled={index === 0}>
          {t("learn.lesson.back")}
        </button>
        <button type="button" className={primary} onClick={stepper.forward} disabled={!next}>
          {t("learn.lesson.next")}
        </button>
        <button type="button" className={button} onClick={stepper.restart} disabled={index === 0}>
          {t("learn.lesson.restart")}
        </button>
      </div>
    </div>
  );
}
