/**
 * How to hold the cube for a two-corner scan (the "grip lesson", M4). Shown the
 * first time someone scans, and any time after from "How to hold it".
 *
 * The 3D cube's usual view already shows a corner pointing at you (top, front,
 * and right sides), just as the camera should see it. "Turn it over" plays x2 y',
 * which brings the opposite corner to the front.
 */
import { parseAlg, solvedState } from "@solvepath/cube-core";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CubeView } from "../cube3d/CubeView";
import { createCubeStore } from "../cube3d/store";
import { GuideLink } from "../guide/GuideLink";

const STEPS = ["corner", "grip", "over", "done"] as const;
/** Seen once on this device: start straight with the camera next time. */
export const LESSON_SEEN_KEY = "solvepath.scan.lessonSeen";

const button =
  "min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border disabled:opacity-60";
const primaryButton = "min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent";

export function GripLesson({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const store = useMemo(() => createCubeStore(), []);
  const kind = STEPS[step]!;

  const go = (next: number) => {
    // Turning over is shown on the way into "Turn it over"; going back puts it back.
    if (next === 2 && step < 2) store.getState().doMoves(parseAlg("x2 y'"));
    if (next < 2 && step >= 2) store.getState().setState(solvedState());
    setStep(next);
  };

  return (
    <section
      aria-labelledby="lesson-title"
      className="flex flex-col gap-3 rounded-3xl border border-border bg-surface p-4"
      data-testid="grip-lesson"
      data-step={kind}
    >
      <h2 id="lesson-title" className="text-xl font-bold">
        <GuideLink anchor="scan.grip-lesson">{t("scanPage.lesson.title")}</GuideLink>
      </h2>
      <div className="grid gap-4 md:grid-cols-[minmax(0,18rem)_1fr] md:items-center">
        <div className="mx-auto w-full max-w-72 rounded-3xl border border-border bg-bg">
          <CubeView store={store} label={t("scanPage.lesson.cubeLabel")} />
        </div>
        <div className="flex flex-col gap-2" aria-live="polite">
          <p className="text-sm text-muted">
            {t("scanPage.lesson.step", { current: step + 1, total: STEPS.length })}
          </p>
          <h3 className="text-lg font-semibold">{t(`scanPage.lesson.${kind}.title`)}</h3>
          <p>{t(`scanPage.lesson.${kind}.text`)}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={step === 0} onClick={() => go(step - 1)}>
          {t("scanPage.lesson.back")}
        </button>
        {step < STEPS.length - 1 ? (
          <button type="button" className={primaryButton} onClick={() => go(step + 1)}>
            {t("scanPage.lesson.next")}
          </button>
        ) : (
          <button type="button" className={primaryButton} onClick={onDone}>
            {t("scanPage.lesson.start")}
          </button>
        )}
      </div>
    </section>
  );
}
