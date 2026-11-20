/**
 * "Next move?" (spec 5.7): a cube partway through a step from a lesson you've started, and
 * four moves. The cube does the move you pick. Wrong answers link back to the lesson.
 * Results feed the Coach.
 */
import { formatAlg, invertMove, type Move } from "@solvepath/cube-core";
import { LESSONS, isRight, type Lesson, type QuizQuestion } from "@solvepath/learning";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { STICKY_STAGE } from "../components/phoneLayout";
import { CubeView } from "../cube3d/CubeView";
import { createCubeStore } from "../cube3d/store";
import { GuideLink } from "../guide/GuideLink";
import { addQuizResult, lessonStatuses } from "../learn/data";
import { lessonText, lessonTitle } from "../learn/text";
import { moveText } from "../solver/labels";
import { solver } from "../solver/client";
import { useCubeSettings } from "../settings/cubeSettings";
import { lessonPath } from "./Learn";

const panel = "rounded-2xl border border-border bg-surface p-4";
const button =
  "min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border disabled:opacity-60";
const primary =
  "min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent disabled:opacity-60";

/** Lessons with steps to ask about (not Notation). */
const ASKABLE = LESSONS.filter(
  (l): l is Lesson & { method: NonNullable<Lesson["method"]> } =>
    l.method !== null && l.stages.length > 0,
);
const BEGINNER = ASKABLE.filter((l) => l.course === "beginner");

type Answered = { move: Move; right: boolean; showing: "picked" | "right" };

export function Quiz() {
  const { t } = useTranslation();
  const store = useMemo(() => createCubeStore(), []);
  const arrowStyle = useCubeSettings((s) => s.arrowStyle);
  const [pool, setPool] = useState<typeof ASKABLE | null>(null);
  const [round, setRound] = useState(0);
  const [asked, setAsked] = useState<{ lesson: Lesson; question: QuizQuestion } | null>(null);
  const [answered, setAnswered] = useState<Answered | null>(null);
  const [score, setScore] = useState({ right: 0, tries: 0 });

  useEffect(() => {
    void lessonStatuses().then((statuses) => {
      const started = ASKABLE.filter((l) => statuses[l.id] !== undefined);
      setPool(started);
    });
  }, []);

  useEffect(() => {
    if (pool === null) return;
    const lessons = pool.length > 0 ? pool : BEGINNER;
    const lesson = lessons[Math.floor(Math.random() * lessons.length)]!;
    let live = true;
    void solver()
      .question(lesson.method, lesson.stages)
      .then((question) => {
        if (!live || !question) return;
        store.getState().setState(question.state);
        setAsked({ lesson, question });
      });
    return () => {
      live = false;
    };
  }, [pool, round, store]);

  const choose = (move: Move) => {
    if (!asked || answered) return;
    const right = isRight(asked.question, move);
    store.getState().doMoves([move]);
    setAnswered({ move, right, showing: "picked" });
    setScore((s) => ({ right: s.right + (right ? 1 : 0), tries: s.tries + 1 }));
    void addQuizResult(asked.lesson.id, right);
  };
  const showRight = () => {
    if (!asked || !answered) return;
    store.getState().doMoves([invertMove(answered.move), asked.question.answer]);
    setAnswered({ ...answered, showing: "right" });
  };
  const next = () => {
    setAsked(null);
    setAnswered(null);
    setRound((r) => r + 1);
  };

  const name = (m: Move) => formatAlg([m]);

  return (
    <section aria-labelledby="quiz-heading" className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted">
          <Link to="/learn" className="underline">
            {t("learn.heading")}
          </Link>
        </p>
        <h1 id="quiz-heading" className="text-3xl font-bold">
          <GuideLink anchor="learn.quiz">{t("learn.quiz.heading")}</GuideLink>
        </h1>
        <p className="mt-2 text-muted">{t("learn.quiz.intro")}</p>
        {pool?.length === 0 && <p className="mt-2">{t("learn.quiz.noLessons")}</p>}
      </div>
      <div className={`${panel} grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2`}>
        <div className={STICKY_STAGE}>
          <div className="aspect-square w-full max-w-[min(100%,50dvh)] md:max-w-[min(100%,60dvh)]">
            <CubeView store={store} label={t("learn.lesson.cube")} arrowStyle={arrowStyle} />
          </div>
        </div>
        <div className="flex flex-col gap-3" data-testid="quiz">
          {asked === null ? (
            <p className="text-muted">{t("learn.quiz.making")}</p>
          ) : (
            <>
              <p className="text-sm text-muted">
                {t("learn.quiz.from", { lesson: lessonTitle(t, asked.lesson.id) })} ·{" "}
                {t("learn.quiz.score", score)}
              </p>
              <h2 className="text-xl font-semibold">{t("learn.quiz.which")}</h2>
              {lessonText(t, asked.lesson.id) && (
                <p className="text-sm">{lessonText(t, asked.lesson.id)!.goal}</p>
              )}
              <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
                {asked.question.choices.map((m) => {
                  const isAnswer = isRight(asked.question, m);
                  return (
                    <button
                      key={name(m)}
                      type="button"
                      onClick={() => choose(m)}
                      disabled={answered !== null && m !== answered.move && !isAnswer}
                      aria-label={t("learn.quiz.choice", { move: name(m), words: moveText(t, m) })}
                      className={`${button} flex flex-col items-start py-2 text-left ${
                        answered && isAnswer ? "outline-4 outline-success outline-solid" : ""
                      }`}
                      data-answer={isAnswer || undefined}
                    >
                      <span className="font-mono text-2xl">{name(m)}</span>
                      <span className="text-sm font-normal">{moveText(t, m)}</span>
                    </button>
                  );
                })}
              </div>
              {answered && (
                <p
                  role="status"
                  className={`font-semibold ${answered.right ? "text-success" : ""}`}
                  data-testid="quiz-result"
                >
                  {answered.right
                    ? t("learn.quiz.right", { move: name(asked.question.answer) })
                    : t("learn.quiz.wrong", { move: name(asked.question.answer) })}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {answered && !answered.right && answered.showing === "picked" && (
                  <button type="button" className={button} onClick={showRight}>
                    {t("learn.quiz.showRight")}
                  </button>
                )}
                {answered && !answered.right && (
                  <Link to={lessonPath(asked.lesson.id)} className={`${button} content-center`}>
                    {t("learn.quiz.replay")}
                  </Link>
                )}
                {answered && (
                  <button type="button" className={primary} onClick={next}>
                    {t("learn.quiz.next")}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
