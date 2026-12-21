/**
 * One lesson (spec 5.7): the goal in one sentence, a few short steps, an example cube to
 * step through with the app's own moves, the algorithms it uses, and practice.
 */
import { tellIfFails } from "../components/notice";
import { BEGINNER, TWO_LOOK } from "@solvepath/algs";
import type { CubeState, Move } from "@solvepath/cube-core";
import { COURSES, drillById, LESSONS, lessonById, type Lesson } from "@solvepath/learning";
import type { TFunction } from "i18next";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { STICKY_STAGE } from "../components/phoneLayout";
import { CubeView } from "../cube3d/CubeView";
import { createCubeStore } from "../cube3d/store";
import { GuideLink } from "../guide/GuideLink";
import { finishLesson, lessonStatuses, startLesson } from "../learn/data";
import { StepperControls, useStepper } from "../learn/MoveStepper";
import { NotationPractice } from "../learn/NotationPractice";
import { lessonText, lessonTitle } from "../learn/text";
import { askSolver } from "../solver/client";
import { markedPieces, type MarkedPiece } from "../solver/stageMarks";
import { useCubeSettings } from "../settings/cubeSettings";
import { lessonPath } from "../learn/paths";

const button = "sp-btn";
const primary = "sp-btn-primary";
const panel = "sp-card p-4";

const NO_MOVES: Move[] = [];

const SIMPLE_ALGS = [
  ...BEGINNER,
  ...TWO_LOOK.edgeOrientation,
  ...TWO_LOOK.cornerPermutation,
  ...TWO_LOOK.cornerOrientation,
  ...TWO_LOOK.edgePermutation,
];

/** The other lessons that use an algorithm with the same moves. */
function alsoIn(lesson: Lesson, moves: string): Lesson[] {
  return LESSONS.filter(
    (l) =>
      l.id !== lesson.id &&
      l.algIds.some((id) => SIMPLE_ALGS.find((a) => a.id === id)?.moves === moves),
  );
}

/** The courses that lead on, one to the next. */
const PATH_COURSES: readonly string[] = ["notation", "beginner", "cfop2", "cfop"];

export function LessonPage() {
  const { course, lesson: name } = useParams();
  const id = `${course}.${name}`;
  const lesson = lessonById(id);
  return lesson ? <LessonView key={id} lesson={lesson} /> : <LessonMissing />;
}

function LessonMissing() {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-4">
      <p>{t("learn.lesson.notFound")}</p>
      <Link to="/learn" className="inline-block min-h-6 py-1 underline">
        {t("learn.lesson.back2")}
      </Link>
    </section>
  );
}

function LessonView({ lesson }: { lesson: Lesson }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const text = lessonText(t, lesson.id)!;
  const statuses = useLiveQuery(lessonStatuses, []);
  const done = statuses?.[lesson.id] === "done";
  useEffect(() => {
    tellIfFails(startLesson(lesson.id));
  }, [lesson.id]);

  const course = COURSES.find((c) => c.id === lesson.course)!;
  const at = course.lessons.indexOf(lesson);
  // The main path runs Notation to Full CFOP; Roux and ZZ are each a course of their own.
  const nextCourse = PATH_COURSES.includes(course.id)
    ? COURSES[COURSES.indexOf(course) + 1]
    : undefined;
  const nextLesson =
    course.lessons[at + 1] ??
    (nextCourse && PATH_COURSES.includes(nextCourse.id) ? nextCourse.lessons[0] : undefined);

  // One entry per set of moves (the Beginner corner moves have two uses).
  const algs: { moves: string; name: string | null; uses: string[] }[] = [];
  for (const algId of lesson.algIds) {
    const a = SIMPLE_ALGS.find((x) => x.id === algId);
    if (!a) continue;
    const use = "use" in a && typeof a.use === "string" ? a.use : null;
    const same = algs.find((x) => x.moves === a.moves);
    if (same) {
      if (use) same.uses.push(use);
    } else {
      algs.push({ moves: a.moves, name: a.name ?? null, uses: use ? [use] : [] });
    }
  }

  return (
    <section aria-labelledby="lesson-heading" className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted mb-3">
          <Link to="/learn" className="inline-block min-h-6 py-1 underline">
            {t("learn.heading")}
          </Link>{" "}
          · {t(`learn.courses.${lesson.course}.title`)}
        </p>
        <h1 id="lesson-heading" className="sp-title">
          {text.title}
        </h1>
        <p className="mt-2 text-lg">
          <span className="font-semibold">{t("learn.lesson.goal")}:</span> {text.goal}
        </p>
      </div>
      {/* A computer: the words on the left, the cube in the middle, the moves and buttons on
          the right. A phone: all in one column, in this order. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)_minmax(0,24rem)]">
        <ol className="flex list-decimal flex-col gap-2 pl-6 xl:col-start-1 xl:row-start-1 xl:text-lg">
          {text.paragraphs.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ol>

        <div className="xl:col-start-2 xl:row-start-1 xl:self-start">
          {lesson.id === "notation.turns" ? (
            <NotationPractice onDone={() => tellIfFails(finishLesson(lesson.id))} />
          ) : (
            lesson.drill && <Example drillId={lesson.drill} />
          )}
        </div>

        <div className="flex flex-col gap-6 xl:col-start-3 xl:row-start-1 xl:self-start">
          {algs.length > 0 && (
            <div className={panel}>
              <h2 className="mb-2 text-lg font-semibold">{t("learn.lesson.algs")}</h2>
              <ul className="flex flex-col gap-3">
                {algs.map((a) => {
                  const others = alsoIn(lesson, a.moves);
                  return (
                    <li key={a.moves}>
                      {a.name && <p className="font-semibold">{a.name}</p>}
                      <p className="font-mono text-lg">{a.moves}</p>
                      {a.uses.map((use) => (
                        <p key={use} className="text-sm text-muted">
                          {use}
                        </p>
                      ))}
                      {others.length > 0 && (
                        <p className="text-sm">
                          {t("learn.lesson.alsoIn", {
                            where: others.map((l) => lessonTitle(t, l.id)).join(", "),
                          })}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {lesson.drill && <PracticeOnCube drillId={lesson.drill} />}

          <div className="flex flex-wrap items-center gap-3">
            {done ? (
              <p className="font-semibold text-success" role="status" data-testid="lesson-done">
                {t("learn.lesson.isDone")}
              </p>
            ) : (
              <button
                type="button"
                className={primary}
                onClick={() => tellIfFails(finishLesson(lesson.id))}
                data-testid="lesson-finish"
              >
                {t("learn.lesson.done")}
              </button>
            )}
            {nextLesson && (
              <button
                type="button"
                className={button}
                onClick={() => void navigate(lessonPath(nextLesson.id))}
              >
                {t("learn.lesson.nextLesson", { title: lessonTitle(t, nextLesson.id) })}
              </button>
            )}
            <GuideLink anchor="learn.lessons">{t("learn.lesson.howTo")}</GuideLink>
          </div>
        </div>
      </div>
    </section>
  );
}

/** A cube ready for the lesson's step, and the app's moves for it, one at a time. */
function Example({ drillId }: { drillId: string }) {
  const { t } = useTranslation();
  const store = useMemo(() => createCubeStore(), []);
  const [cube, setCube] = useState<{ start: CubeState; moves: Move[] } | null>(null);
  const [round, setRound] = useState(0);
  const arrowStyle = useCubeSettings((s) => s.arrowStyle);
  const stepper = useStepper(store, cube?.start ?? null, cube?.moves ?? NO_MOVES);
  // Mark the pieces this step puts in place, and say which to watch.
  const kind = drillById(drillId)?.stage ?? "";
  const marked = useMemo(
    () => (cube ? markedPieces(kind, cube.start, cube.moves) : null),
    [cube, kind],
  );
  const turns = cube ? cube.moves.filter((m) => !"xyz".includes(m.family)).length : 0;
  useEffect(() => {
    let live = true;
    tellIfFails(
      askSolver((s) => s.drill(drillId)).then((made) => {
        if (!live || !made) return;
        store.getState().setState(made.held);
        setCube({ start: made.held, moves: made.stage });
      }),
    );
    return () => {
      live = false;
    };
  }, [drillId, store, round]);
  return (
    <div className={`${panel} grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2`}>
      <div className={STICKY_STAGE}>
        <div className="aspect-square w-full max-w-[min(100%,50dvh)] md:max-w-[min(100%,60dvh)]">
          <CubeView
            store={store}
            label={t("learn.lesson.cube")}
            arrow={stepper.next}
            arrowStyle={arrowStyle}
            highlightMove={stepper.next}
            {...(marked ? { autoMarks: marked.marks } : {})}
          />
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("learn.lesson.example")}</h2>
        <p>{t("learn.lesson.exampleHelp")}</p>
        {marked && marked.pieces.length > 0 && (
          <p className="font-semibold" data-testid="lesson-watch">
            {watchText(t, marked.pieces, turns)}
          </p>
        )}
        {cube ? (
          <StepperControls stepper={stepper} count={cube.moves.length} />
        ) : (
          <p className="text-muted">{t("learn.lesson.making")}</p>
        )}
        <button
          type="button"
          className={`${button} self-start`}
          onClick={() => {
            setCube(null);
            setRound((r) => r + 1);
          }}
        >
          {t("learn.lesson.another")}
        </button>
      </div>
    </div>
  );
}

/** "Watch the pink corner and the teal corner over the next 7 moves." */
function watchText(t: TFunction, pieces: readonly MarkedPiece[], turns: number): string {
  const names = pieces.map((p) =>
    t("learn.lesson.piece", {
      color: t(`learn.lesson.markColors.${p.color}`),
      kind: t(p.corner ? "learn.lesson.corner" : "learn.lesson.edge"),
    }),
  );
  const last = names.pop()!;
  const all = names.length === 0 ? last : t("learn.lesson.and", { first: names.join(", "), last });
  return turns === 1
    ? t("learn.lesson.watchOne", { pieces: all })
    : t("learn.lesson.watch", { pieces: all, count: turns });
}

/** "Set it up on my cube": a fresh cube for this step, opened on Solve to set up and solve. */
function PracticeOnCube({ drillId }: { drillId: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  return (
    <div className={`${panel} flex flex-col gap-2`}>
      <h2 className="text-lg font-semibold">{t("learn.lesson.practice")}</h2>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={button}
          disabled={busy}
          onClick={() => {
            setBusy(true);
            tellIfFails(
              askSolver((s) => s.drill(drillId))
                .then((made) => {
                  if (!made) return;
                  void navigate(
                    `/solve?practice=${encodeURIComponent(drillId)}&setup=${encodeURIComponent(made.setup)}`,
                  );
                })
                .finally(() => setBusy(false)),
            );
          }}
        >
          {t("learn.lesson.onCube")}
        </button>
      </div>
    </div>
  );
}
