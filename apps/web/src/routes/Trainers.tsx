/**
 * Algorithm trainers (spec 5.7, PLAN.md 8.2): "Name it" (see a case, pick its name) and
 * "Solve it" (set a case up on your cube, solve it, timed). Leitner boxes bring back the
 * cases you miss or are slow on.
 */
import { caseById, defaultAlg } from "@solvepath/algs";
import type { CubeState } from "@solvepath/cube-core";
import {
  caseCube,
  dueCount,
  knownCount,
  nameChoices,
  nextCase,
  TARGET_MS,
  TRAINER_SET_IDS,
  TRAINER_SETS,
  type SrsCard,
  type TrainerSetId,
} from "@solvepath/learning";
import { useLiveQuery } from "dexie-react-hooks";
import type { TFunction } from "i18next";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { GuideLink } from "../guide/GuideLink";
import { CasePicture } from "../learn/CasePicture";
import { addTrainerResult, srsCards } from "../learn/data";
import { caseTitle } from "../learn/names";
import { useLearnPrefs } from "../learn/prefs";
import { faceColor } from "../solver/labels";
import { solver } from "../solver/client";
import { casePath } from "./Algorithms";

const panel = "rounded-2xl border border-border bg-surface p-4";
const button =
  "min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border disabled:opacity-60";
const primary =
  "min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent disabled:opacity-60";

/** Naming a case within this long counts as knowing it at a glance. */
const RECOGNIZE_MS = 4000;
const NO_CARDS = new Map<string, SrsCard>();

type Mode = "recognize" | "execute";
const isSet = (s: string | null): s is TrainerSetId =>
  s !== null && (TRAINER_SET_IDS as readonly string[]).includes(s);

/** The moves your pick (or the usual algorithm) uses for a case. */
function useAlgFor(caseId: string): string {
  const preferred = useLearnPrefs((s) => s.preferred[caseId]);
  const entry = caseById(caseId);
  return preferred ?? (entry ? defaultAlg(entry) : "");
}

export function Trainers() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const set: TrainerSetId = isSet(params.get("set")) ? (params.get("set") as TrainerSetId) : "pll";
  const [mode, setMode] = useState<Mode | null>(null);
  const cards = useLiveQuery(srsCards, []) ?? NO_CARDS;
  const [now] = useState(() => Date.now());

  const pickSet = (s: TrainerSetId) => {
    setMode(null);
    setParams({ set: s }, { replace: true });
  };

  return (
    <section aria-labelledby="trainers-heading" className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted">
          <Link to="/learn" className="underline">
            {t("learn.heading")}
          </Link>
        </p>
        <h1 id="trainers-heading" className="text-3xl font-bold">
          <GuideLink anchor="learn.trainers">{t("learn.trainers.heading")}</GuideLink>
        </h1>
        <p className="mt-2 text-muted">{t("learn.trainers.intro")}</p>
      </div>

      <div
        role="radiogroup"
        aria-label={t("learn.trainers.heading")}
        className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {TRAINER_SET_IDS.map((s) => {
          const ids = TRAINER_SETS[s];
          const due = dueCount(ids, cards, now);
          const chosen = s === set;
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={chosen}
              onClick={() => pickSet(s)}
              className={`rounded-2xl border-2 bg-surface p-4 text-left ${
                chosen ? "border-accent" : "border-border hover:border-accent"
              }`}
              data-testid="trainer-set"
            >
              <span className="flex items-center justify-between gap-2 font-semibold">
                {t(`learn.trainers.sets.${s}`)}
                {chosen && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    className="size-5 text-accent"
                    fill="currentColor"
                  >
                    <path d="M8 13.6 4.4 10l-1.2 1.2L8 16l9-9-1.2-1.2z" />
                  </svg>
                )}
              </span>
              <span className="block text-sm" data-testid="trainer-known">
                {t("learn.trainers.known", { known: knownCount(ids, cards), count: ids.length })}
              </span>
              {due > 0 && (
                <span className="block text-sm text-muted">
                  {t("learn.trainers.due", { count: due })}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {mode === null ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
          <button
            type="button"
            className={`${panel} text-left hover:border-accent`}
            onClick={() => setMode("recognize")}
          >
            <span className="block text-lg font-semibold">{t("learn.trainers.recognize")}</span>
            <span className="block text-sm text-muted">{t("learn.trainers.recognizeAbout")}</span>
          </button>
          <button
            type="button"
            className={`${panel} text-left hover:border-accent`}
            onClick={() => setMode("execute")}
          >
            <span className="block text-lg font-semibold">{t("learn.trainers.execute")}</span>
            <span className="block text-sm text-muted">{t("learn.trainers.executeAbout")}</span>
          </button>
        </div>
      ) : mode === "recognize" ? (
        <Recognize key={set} set={set} cards={cards} onStop={() => setMode(null)} />
      ) : (
        <Execute key={set} set={set} cards={cards} onStop={() => setMode(null)} />
      )}
    </section>
  );
}

const boxText = (t: TFunction, card: SrsCard | undefined) =>
  card ? t("learn.trainers.box", { box: card.box }) : t("learn.trainers.boxNew");

// ---- Name it ----

interface Question {
  caseId: string;
  state: CubeState;
  choices: string[];
}

function ask(
  set: TrainerSetId,
  cards: ReadonlyMap<string, SrsCard>,
  last: string | null,
): Question {
  const caseId = nextCase(TRAINER_SETS[set], cards, Date.now(), last);
  return {
    caseId,
    state: caseCube(caseId, Math.random, false).state,
    choices: nameChoices(set, caseId, Math.random),
  };
}

function Recognize({
  set,
  cards,
  onStop,
}: {
  set: TrainerSetId;
  cards: ReadonlyMap<string, SrsCard>;
  onStop: () => void;
}) {
  const { t } = useTranslation();
  const [question, setQuestion] = useState(() => ask(set, cards, null));
  const [answer, setAnswer] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, tries: 0 });
  const alg = useAlgFor(question.caseId);
  const name = caseTitle(t, question.caseId);
  const right = answer === question.caseId;
  // When the case was drawn (same clock as event times).
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = performance.now();
  }, [question]);

  const choose = (id: string, at: number) => {
    if (answer !== null) return;
    const ms = Math.round(at - shownAt.current);
    const correct = id === question.caseId;
    setAnswer(id);
    setScore((s) => ({ right: s.right + (correct ? 1 : 0), tries: s.tries + 1 }));
    void addTrainerResult(question.caseId, "recognize", ms, correct, correct && ms < RECOGNIZE_MS);
  };

  return (
    <div
      className={`${panel} grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2`}
      data-testid="recognize"
      data-case={question.caseId}
    >
      <div className="flex justify-center">
        <CasePicture
          state={question.state}
          topOnly={set === "ocll" || set === "oll"}
          label={t("learn.trainers.which")}
          className="w-full max-w-64"
        />
      </div>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted">
          {boxText(t, cards.get(question.caseId))} · {t("learn.trainers.score", score)}
        </p>
        <h2 className="text-xl font-semibold">{t("learn.trainers.which")}</h2>
        <div className="grid grid-cols-2 gap-2">
          {question.choices.map((id) => (
            <button
              key={id}
              type="button"
              onClick={(e) => choose(id, e.timeStamp)}
              disabled={answer !== null && id !== answer && id !== question.caseId}
              className={`${button} ${
                answer !== null && id === question.caseId
                  ? "outline-4 outline-success outline-solid"
                  : ""
              }`}
            >
              {caseTitle(t, id)}
            </button>
          ))}
        </div>
        {answer !== null && (
          <>
            <p
              role="status"
              className={`font-semibold ${right ? "text-success" : ""}`}
              data-testid="recognize-result"
            >
              {right ? t("learn.trainers.right", { name }) : t("learn.trainers.wrong", { name })}
            </p>
            <p className="font-mono text-lg">{alg}</p>
            <Link to={casePath(question.caseId)} className="self-start underline">
              {name}
            </Link>
          </>
        )}
        <div className="flex flex-wrap gap-2">
          {answer !== null && (
            <button
              type="button"
              className={primary}
              onClick={() => {
                setAnswer(null);
                setQuestion(ask(set, cards, question.caseId));
              }}
            >
              {t("learn.trainers.next")}
            </button>
          )}
          <button type="button" className={button} onClick={onStop}>
            {t("learn.trainers.stop")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- Solve it ----

type Clock =
  { kind: "ready" } | { kind: "running"; since: number } | { kind: "stopped"; ms: number };

function Execute({
  set,
  cards,
  onStop,
}: {
  set: TrainerSetId;
  cards: ReadonlyMap<string, SrsCard>;
  onStop: () => void;
}) {
  const { t } = useTranslation();
  const [last, setLast] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [made, setMade] = useState<{ caseId: string; setup: string } | null>(null);
  const [clock, setClock] = useState<Clock>({ kind: "ready" });
  const [shown, setShown] = useState(0);
  const [result, setResult] = useState<boolean | null>(null);
  const [showAlg, setShowAlg] = useState(false);
  const cardsRef = useRef(cards);
  useEffect(() => {
    cardsRef.current = cards;
  }, [cards]);

  useEffect(() => {
    let live = true;
    const caseId = nextCase(TRAINER_SETS[set], cardsRef.current, Date.now(), last);
    void solver()
      .caseCube(caseId)
      .then((cube) => {
        if (live) setMade({ caseId, setup: cube.setup });
      });
    return () => {
      live = false;
    };
  }, [set, last, round]);

  // The clock's numbers, while it runs.
  useEffect(() => {
    if (clock.kind !== "running") return;
    let frame = requestAnimationFrame(function tick() {
      setShown(performance.now() - clock.since);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [clock]);

  const press = () => {
    if (clock.kind === "ready") setClock({ kind: "running", since: performance.now() });
    else if (clock.kind === "running") {
      const ms = Math.round(performance.now() - clock.since);
      setShown(ms);
      setClock({ kind: "stopped", ms });
    }
  };
  const pressRef = useRef(press);
  useEffect(() => {
    pressRef.current = press;
  });
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("button, a, input, select, textarea")) return;
      e.preventDefault();
      pressRef.current();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  const finish = (worked: boolean) => {
    if (!made || clock.kind !== "stopped") return;
    setResult(worked);
    void addTrainerResult(
      made.caseId,
      "execute",
      clock.ms,
      worked,
      worked && clock.ms < TARGET_MS[set],
    );
  };
  const next = () => {
    setLast(made?.caseId ?? null);
    setRound((r) => r + 1);
    setMade(null);
    setClock({ kind: "ready" });
    setShown(0);
    setResult(null);
    setShowAlg(false);
  };

  const seconds = (ms: number) => (ms / 1000).toFixed(2);
  const target = TARGET_MS[set];

  return (
    <div className={`${panel} flex flex-col gap-4`} data-testid="execute">
      {made === null ? (
        <p className="text-muted">{t("learn.trainers.making")}</p>
      ) : (
        <>
          <div>
            <p className="text-sm text-muted">{boxText(t, cards.get(made.caseId))}</p>
            <h2 className="text-xl font-semibold">{t("learn.trainers.setUpTitle")}</h2>
            <p>
              {t("learn.trainers.setUp", {
                top: t(`colors.${faceColor("U")}`),
                front: t(`colors.${faceColor("F")}`),
              })}
            </p>
            <p className="mt-1 font-mono text-xl" data-testid="execute-setup">
              {made.setup}
            </p>
          </div>
          <p className="text-sm text-muted">
            {t("learn.trainers.target", { time: target / 1000 })} · {t("learn.trainers.startHelp")}
          </p>
          <button
            type="button"
            onClick={press}
            disabled={clock.kind === "stopped"}
            aria-label={t("learn.trainers.clock")}
            className="min-h-32 rounded-2xl bg-raised font-mono text-6xl font-bold tabular-nums disabled:opacity-100"
            data-testid="execute-clock"
          >
            {seconds(clock.kind === "stopped" ? clock.ms : shown)}
            <span className="block font-sans text-base font-medium text-muted">
              {clock.kind === "ready"
                ? t("learn.trainers.tapToStart")
                : clock.kind === "running"
                  ? t("learn.trainers.tapToStop")
                  : ""}
            </span>
          </button>
          {clock.kind === "stopped" && result === null && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primary} onClick={() => finish(true)}>
                {t("learn.trainers.worked")}
              </button>
              <button type="button" className={button} onClick={() => finish(false)}>
                {t("learn.trainers.failed")}
              </button>
            </div>
          )}
          {result !== null && clock.kind === "stopped" && (
            <p
              role="status"
              className={`font-semibold ${result && clock.ms < target ? "text-success" : ""}`}
              data-testid="execute-result"
            >
              {caseTitle(t, made.caseId)}:{" "}
              {result && clock.ms < target
                ? t("learn.trainers.fast", { time: seconds(clock.ms) })
                : t("learn.trainers.slow", { time: seconds(clock.ms) })}
            </p>
          )}
          {showAlg || result !== null ? (
            <AlgLine caseId={made.caseId} />
          ) : (
            <button
              type="button"
              className={`${button} self-start`}
              onClick={() => setShowAlg(true)}
            >
              {t("learn.trainers.showAlg")}
            </button>
          )}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {result !== null && (
          <button type="button" className={primary} onClick={next}>
            {t("learn.trainers.next")}
          </button>
        )}
        <button type="button" className={button} onClick={onStop}>
          {t("learn.trainers.stop")}
        </button>
      </div>
    </div>
  );
}

function AlgLine({ caseId }: { caseId: string }) {
  const { t } = useTranslation();
  const alg = useAlgFor(caseId);
  return (
    <p>
      <Link to={casePath(caseId)} className="underline">
        {caseTitle(t, caseId)}
      </Link>
      : <span className="font-mono text-lg">{alg}</span>
    </p>
  );
}
