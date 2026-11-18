import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { patternById } from "@solvepath/algs";
import {
  applyMoves,
  formatMove,
  invertMove,
  parseAlg,
  solvedState,
  type CubeState,
} from "@solvepath/cube-core";
import type { SolvePlan } from "@solvepath/solvers";
import { CubeThumb } from "../components/CubeThumb";
import { CubeView } from "../cube3d/CubeView";
import { createCubeStore } from "../cube3d/store";
import { GuideLink } from "../guide/GuideLink";
import { useCubeSettings } from "../settings/cubeSettings";
import { CROSS_CHOICES, METHODS, useSolveSettings } from "../settings/solveSettings";
import { solver } from "../solver/client";
import { isRotation, stageAt, stageStarts, stateAfter, stepsOf } from "../solver/follow";
import { caseName, faceColor, stageText, WHITE_FACE } from "../solver/labels";

const button =
  "min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border disabled:opacity-60";
const primaryButton =
  "min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent disabled:opacity-60";
const panel = "rounded-2xl border border-border bg-surface p-4";

interface Following {
  start: CubeState;
  plan: SolvePlan;
}

export function Solve() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const patternKey = params.get("pattern");
  const pattern = patternKey ? patternById(`pattern.${patternKey}`) : undefined;
  // A link like solve?setup=R%20U%20F' (from the Scan Lab) starts with that cube.
  const setup = useMemo(() => {
    const text = params.get("setup");
    if (text === null) return null;
    try {
      return { text, moves: parseAlg(text) };
    } catch {
      return null;
    }
  }, [params]);
  const store = useMemo(
    () => createCubeStore(setup ? applyMoves(solvedState(), setup.moves) : solvedState()),
    [setup],
  );
  const method = useSolveSettings((s) => s.method);
  const setMethod = useSolveSettings((s) => s.setMethod);
  const cross = useSolveSettings((s) => s.cross);
  const setCross = useSolveSettings((s) => s.setCross);
  const arrowStyle = useCubeSettings((s) => s.arrowStyle);
  const [following, setFollowing] = useState<Following | null>(null);
  const [cursor, setCursor] = useState(0);
  const [status, setStatus] = useState<"idle" | "solving" | "failed">("idle");
  const [scrambling, setScrambling] = useState(false);
  const [text, setText] = useState("");
  const [badMoves, setBadMoves] = useState(false);

  // Start the solver now, so its tables are ready by the time someone presses Solve.
  useEffect(() => void solver(), []);

  const steps = useMemo(() => (following ? stepsOf(following.plan) : []), [following]);
  const next = steps[cursor]?.move;

  const forward = () => {
    if (!next) return;
    store.getState().doMoves([next]);
    setCursor((c) => c + 1);
  };
  const back = () => {
    const last = steps[cursor - 1]?.move;
    if (!last) return;
    store.getState().doMoves([invertMove(last)]);
    setCursor((c) => c - 1);
  };

  useEffect(() => {
    if (!following) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        forward();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        back();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const doScramble = async () => {
    setScrambling(true);
    try {
      const { randomScrambleForEvent } = await import("cubing/scramble");
      const alg = (await randomScrambleForEvent("333")).toString();
      store.getState().setState(applyMoves(solvedState(), parseAlg(alg)));
    } finally {
      setScrambling(false);
    }
  };

  const doSolve = async () => {
    setStatus("solving");
    try {
      const start = store.getState().state;
      const cfop = method === "cfop" || method === "cfop2";
      const plan = await solver().solve(start, {
        method,
        goal: pattern ? `pattern:${pattern.id}` : "solved",
        startFace: cfop && cross === "any" ? "any" : WHITE_FACE,
        timeMs: 500,
      });
      store.getState().setState(start);
      setFollowing({ start, plan });
      setCursor(0);
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  };

  const stopFollowing = () => {
    setFollowing(null);
    setCursor(0);
  };

  const patternName = pattern ? t(`patterns.names.${patternKey as "superflip"}`) : null;

  return (
    <section aria-labelledby="solve-heading" className="flex flex-col gap-6">
      <div>
        <h1 id="solve-heading" className="text-3xl font-bold">
          <GuideLink anchor="feature.solve">{t("solve.heading")}</GuideLink>
        </h1>
        <p className="mt-2 text-muted">{t("solve.intro")}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="mx-auto w-full max-w-[min(100%,70dvh)] self-start rounded-3xl border border-border bg-surface">
          <CubeView
            store={store}
            label={t("solve.cubeLabel")}
            interactive={!following}
            arrow={following ? (next ?? null) : null}
            arrowStyle={arrowStyle}
            highlightMove={following ? (next ?? null) : null}
          />
        </div>

        {following ? (
          <FollowPanel
            following={following}
            cursor={cursor}
            onNext={forward}
            onBack={back}
            onPlayStage={(end) => {
              store.getState().doMoves(steps.slice(cursor, end).map((s) => s.move));
              setCursor(end);
            }}
            onJump={(to) => {
              store.getState().setState(stateAfter(following.start, following.plan, to));
              setCursor(to);
            }}
            onRestart={stopFollowing}
          />
        ) : (
          <div className="flex flex-col gap-4">
            <div className={panel}>
              <h2 className="font-semibold">{t("solve.setup")}</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  className={primaryButton}
                  onClick={() => void doScramble()}
                  disabled={scrambling}
                >
                  {scrambling ? t("cube.scrambling") : t("cube.scramble")}
                </button>
                <button type="button" className={button} onClick={() => store.getState().reset()}>
                  {t("cube.reset")}
                </button>
              </div>
              {setup && (
                <div className="mt-3 text-sm" data-testid="solve-loaded">
                  <p className="font-medium">
                    {t("solve.loaded", {
                      top: t(`colors.${faceColor("U")}`),
                      front: t(`colors.${faceColor("F")}`),
                    })}
                  </p>
                  <p className="mt-1 break-words text-muted">
                    {t("solve.loadedMoves", { moves: setup.text })}
                  </p>
                </div>
              )}
              <form
                className="mt-3 flex flex-col gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  try {
                    store.getState().doMoves(parseAlg(text));
                    setBadMoves(false);
                  } catch {
                    setBadMoves(true);
                  }
                }}
              >
                <label htmlFor="solve-moves" className="text-sm font-medium">
                  {t("cube.tryLabel")}
                </label>
                <div className="flex gap-2">
                  <input
                    id="solve-moves"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={t("cube.tryPlaceholder")}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    aria-invalid={badMoves}
                    aria-describedby="solve-moves-help"
                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-raised px-3 font-mono"
                  />
                  <button type="submit" className={button}>
                    {t("cube.doAll")}
                  </button>
                </div>
                <p id="solve-moves-help" className="text-sm text-muted">
                  {badMoves ? <span className="text-danger">{t("cube.badMoves")}</span> : null}
                </p>
              </form>
            </div>

            <fieldset className={panel}>
              <legend className="px-1 font-semibold">
                <GuideLink anchor="settings.solve.method">{t("solve.method")}</GuideLink>
              </legend>
              <div className="flex flex-col gap-2">
                {METHODS.map((m) => (
                  <div key={m} className="flex min-h-11 items-start gap-3">
                    <input
                      id={`solve-method-${m}`}
                      type="radio"
                      name="solve-method"
                      checked={method === m}
                      onChange={() => setMethod(m)}
                      aria-describedby={`solve-method-${m}-help`}
                      className="mt-1 size-5 accent-accent"
                    />
                    <div>
                      <label htmlFor={`solve-method-${m}`} className="block font-medium">
                        {t(`methods.${m}.name`)}
                      </label>
                      <p id={`solve-method-${m}-help`} className="text-sm text-muted">
                        {t(`methods.${m}.help`)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </fieldset>

            {(method === "cfop" || method === "cfop2") && (
              <fieldset className={panel}>
                <legend className="px-1 font-semibold">
                  <GuideLink anchor="settings.solve.cross">{t("solve.cross.legend")}</GuideLink>
                </legend>
                <div className="flex flex-col gap-1">
                  {CROSS_CHOICES.map((c) => (
                    <div key={c} className="flex min-h-11 items-center gap-3">
                      <input
                        id={`solve-cross-${c}`}
                        type="radio"
                        name="solve-cross"
                        checked={cross === c}
                        onChange={() => setCross(c)}
                        className="size-5 accent-accent"
                      />
                      <label htmlFor={`solve-cross-${c}`} className="font-medium">
                        {t(`solve.cross.${c}`)}
                      </label>
                    </div>
                  ))}
                </div>
              </fieldset>
            )}

            <div className={panel}>
              <h2 className="font-semibold">{t("solve.goal")}</h2>
              {pattern && patternName ? (
                <div className="mt-2 flex items-center gap-3">
                  <CubeThumb
                    state={applyMoves(solvedState(), parseAlg(pattern.moves))}
                    label={t("patterns.picture", { name: patternName })}
                    className="size-16"
                  />
                  <div className="flex flex-col gap-1">
                    <p data-testid="solve-goal">{t("solve.goalPattern", { name: patternName })}</p>
                    <Link to="/solve" className="text-sm underline underline-offset-4">
                      {t("solve.goalSolved")}
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="mt-2 flex flex-col gap-1">
                  <p data-testid="solve-goal">{t("solve.goalSolved")}</p>
                  <Link to="/patterns" className="text-sm underline underline-offset-4">
                    {t("nav.patterns")}
                  </Link>
                </div>
              )}
            </div>

            <button
              type="button"
              className={`${primaryButton} min-h-14 text-lg`}
              onClick={() => void doSolve()}
              disabled={status === "solving"}
            >
              {status === "solving" ? t("solve.solving") : t("solve.solveButton")}
            </button>
            {status === "failed" && (
              <p role="alert" className="text-danger">
                {t("solve.failed")}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function FollowPanel({
  following,
  cursor,
  onNext,
  onBack,
  onPlayStage,
  onJump,
  onRestart,
}: {
  following: Following;
  cursor: number;
  onNext: () => void;
  onBack: () => void;
  onPlayStage: (end: number) => void;
  onJump: (cursor: number) => void;
  onRestart: () => void;
}) {
  const { t } = useTranslation();
  const { plan } = following;
  const steps = stepsOf(plan);
  const starts = stageStarts(plan);
  const current = stageAt(plan, cursor);
  const stage = plan.stages[current]!;
  const stageEnd = starts[current]! + stage.moves.length;
  const done = cursor >= steps.length;
  const next = steps[cursor]?.move;
  const text = stageText(t, plan, stage);
  const holdText = stageText(t, plan, { kind: "hold", moves: [], algIds: [] });

  return (
    <div className="flex flex-col gap-4" data-testid="solve-follow">
      <div className={panel}>
        <p className="text-sm text-muted">
          {t(`methods.${plan.method}.name`)} · {t("solve.totalMoves", { count: plan.totalMoves })}
        </p>
        <p className="mt-1">{holdText.purpose}</p>
        {plan.method === "shortest" && (
          <p className="mt-1 text-sm text-muted">{t("solve.shortestNote")}</p>
        )}
      </div>

      <nav aria-label={t("solve.stagesLabel")} className={panel}>
        <h2 className="font-semibold">{t("solve.stagesLabel")}</h2>
        <ol className="mt-2 flex flex-wrap gap-2">
          {plan.stages.map((s, i) => {
            const isCurrent = i === current && !done;
            const finished = done || i < current;
            return (
              <li key={i}>
                <button
                  type="button"
                  aria-current={isCurrent ? "step" : undefined}
                  onClick={() => onJump(starts[i]!)}
                  className={`min-h-11 rounded-xl px-3 text-sm font-medium ${
                    isCurrent
                      ? "bg-accent text-on-accent"
                      : finished
                        ? "bg-raised text-muted"
                        : "bg-raised hover:bg-border"
                  }`}
                >
                  {stageText(t, plan, s).title}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className={panel} aria-live="polite" data-testid="solve-stage" data-kind={stage.kind}>
        {done ? (
          <p className="text-xl font-bold text-success" data-testid="solve-done">
            {plan.goal === "solved" ? t("solve.done") : t("solve.patternDone")}
          </p>
        ) : (
          <>
            <p className="text-sm text-muted">
              {t("solve.stageOf", { current: current + 1, total: plan.stages.length })}
            </p>
            <h2 className="text-xl font-bold">
              <GuideLink anchor="solve.follow">{text.title}</GuideLink>
            </h2>
            <p className="mt-1">{text.purpose}</p>
            {stage.caseId && (
              <p className="mt-1 text-sm text-muted">
                {t("solve.case", { name: caseName(t, stage.caseId) })}
              </p>
            )}
            <p className="mt-3 text-sm font-semibold">{t("solve.stageMoves")}</p>
            <p className="mt-1 flex flex-wrap gap-1 font-mono" data-testid="solve-stage-moves">
              {stage.moves.map((m, i) => {
                const at = starts[current]! + i;
                return (
                  <span
                    key={i}
                    className={`rounded px-1 ${
                      at === cursor ? "bg-accent text-on-accent" : at < cursor ? "text-muted" : ""
                    }`}
                  >
                    {formatMove(m)}
                  </span>
                );
              })}
            </p>
          </>
        )}
        <p className="mt-3 text-sm text-muted" data-testid="solve-progress">
          {t("solve.moveOf", { current: Math.min(cursor + 1, steps.length), total: steps.length })}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {next && (
          <button type="button" className={primaryButton} onClick={onNext}>
            {isRotation(next)
              ? `${t("solve.rotation")} (${formatMove(next)})`
              : t("solve.next", { move: formatMove(next) })}
          </button>
        )}
        <button type="button" className={button} onClick={onBack} disabled={cursor === 0}>
          {t("solve.back")}
        </button>
        {!done && cursor < stageEnd && (
          <button type="button" className={button} onClick={() => onPlayStage(stageEnd)}>
            {t("solve.playStage")}
          </button>
        )}
        <button type="button" className={button} onClick={onRestart}>
          {t("solve.restart")}
        </button>
      </div>
      <p className="text-sm text-muted">{t("solve.keys")}</p>
    </div>
  );
}
