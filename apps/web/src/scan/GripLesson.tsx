/**
 * How to hold the cube for a two-corner scan (the "grip lesson", M4). Shown the
 * first time someone scans, and any time after from "How to hold it".
 *
 * A lesson scene (cube3d/lesson.tsx) shows what the words say: a phone, the cube
 * with one corner pointing at its camera, and a cartoon hand holding the far corner
 * from behind, fingers only on the three sides the camera can't see. "Turn it over"
 * lets go, plays x2 y' (which brings the opposite corner to the front), and grips again.
 */
import { parseAlg, solvedState } from "@solvepath/cube-core";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CubeView } from "../cube3d/CubeView";
import {
  LessonHand,
  LessonPhone,
  type HandPose,
  type LessonCamera,
  type Vec3,
} from "../cube3d/lesson";
import { createCubeStore } from "../cube3d/store";
import { GuideLink } from "../guide/GuideLink";

const STEPS = ["corner", "grip", "over", "done"] as const;
/** Seen once on this device: start straight with the camera next time. */
export const LESSON_SEEN_KEY = "solvepath.scan.lessonSeen";

const button =
  "min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border disabled:opacity-60";
const primaryButton = "min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent";

// The scene's directions. The corner UFR points at the phone along `toward`; `up` is
// "up" for the phone and the picture (the cube is tipped, as a person holds it), and
// `side` is across.
const unit = (p: Vec3): Vec3 => {
  const n = Math.hypot(...p);
  return [p[0] / n, p[1] / n, p[2] / n];
};
const toward = unit([1, 1, 1]);
const up = unit([-1, 2, -1]);
const side = unit([-1, 0, 1]);
const at = (...terms: [number, Vec3][]): Vec3 =>
  terms.reduce<[number, number, number]>(
    (sum, [k, p]) => [sum[0] + k * p[0], sum[1] + k * p[1], sum[2] + k * p[2]],
    [0, 0, 0],
  );

const PHONE_AT = at([6.5, toward]);
const CAMERA: LessonCamera = {
  position: at([9, side], [-15, toward], [4, up]),
  target: at([1.6, toward], [-0.4, up]),
  up,
};
/** The far corner (DBL) is at -1.5 on every axis: fingertips rest on D, L, and B near it. */
const HAND: HandPose = {
  palm: at([-1.5 * Math.sqrt(3) - 0.75, toward]),
  tips: [
    [-0.8, -1.72, -0.75], // thumb on D
    [-1.72, -0.55, -1.0], // on L
    [-1.0, -0.6, -1.72], // on B
    [-0.35, -1.05, -1.72], // on B
  ],
  arm: at([-2.4, toward], [-1.6, up], [0.5, side]),
};
const LET_GO_DIRECTION = at([-1, toward], [-0.3, up]);

/** How long the hand takes to let go before the turn, and the turn before it grips again. */
const LET_GO_MS = 450;
const TURN_MS = 900;

export function GripLesson({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [holding, setHolding] = useState(true);
  const store = useMemo(() => createCubeStore(), []);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((id) => clearTimeout(id)), []);
  const kind = STEPS[step]!;

  const go = (next: number) => {
    timers.current.forEach((id) => clearTimeout(id));
    timers.current = [];
    // Turning over is shown on the way into "Turn it over"; going back puts it back.
    if (next === 2 && step < 2) {
      setHolding(false);
      timers.current.push(
        window.setTimeout(() => store.getState().doMoves(parseAlg("x2 y'")), LET_GO_MS),
        window.setTimeout(() => setHolding(true), LET_GO_MS + TURN_MS),
      );
    } else {
      setHolding(true);
      if (next < 2 && step >= 2) store.getState().setState(solvedState());
    }
    setStep(next);
  };

  const lesson = useMemo(
    () => ({
      camera: CAMERA,
      props: (
        <>
          <LessonPhone at={PHONE_AT} toward={[0, 0, 0]} up={up} />
          <LessonHand pose={HAND} holding={holding} away={LET_GO_DIRECTION} />
        </>
      ),
    }),
    [holding],
  );

  return (
    <section
      aria-labelledby="lesson-title"
      className="flex flex-col gap-3 rounded-3xl border border-border bg-surface p-4"
      data-testid="grip-lesson"
      data-step={kind}
      data-holding={holding}
    >
      <h2 id="lesson-title" className="text-xl font-bold">
        <GuideLink anchor="scan.grip-lesson">{t("scanPage.lesson.title")}</GuideLink>
      </h2>
      <div className="grid gap-4 md:grid-cols-[minmax(0,24rem)_1fr] md:items-center">
        <div className="mx-auto w-full max-w-96 overflow-hidden rounded-3xl border border-border">
          <CubeView store={store} label={t("scanPage.lesson.cubeLabel")} lesson={lesson} />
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
