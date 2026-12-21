import { tellIfFails } from "../components/notice";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { mosaicById, mosaicGoalId, patternById } from "@solvepath/algs";
import {
  applyMoves,
  formatAlg,
  formatMove,
  invertMove,
  orientationOf,
  parseAlg,
  solvedState,
  type CubeState,
  type Move,
} from "@solvepath/cube-core";
import { makePlan, type GoalId, type SolvePlan } from "@solvepath/solvers";
import { CubeThumb } from "../components/CubeThumb";
import { MosaicPicture } from "../components/MosaicPicture";
import { CubeTools } from "../cube3d/CubeTools";
import { CubeView } from "../cube3d/CubeView";
import { createCubeStore } from "../cube3d/store";
import { STICKY_ACTIONS, STICKY_STAGE } from "../components/phoneLayout";
import { GuideLink } from "../guide/GuideLink";
import { isPracticeId, practiceMethod, practiceName } from "../learn/names";
import { DrillTimer } from "../learn/DrillTimer";
import { useLearnPrefs } from "../learn/prefs";
import { useCubeSettings } from "../settings/cubeSettings";
import { CROSS_CHOICES, METHODS, useSolveSettings } from "../settings/solveSettings";
import { askSolver, solver } from "../solver/client";
import { arriveFromRescan, type RescanView } from "../solver/arrival";
import { isRotation, stageAt, stageStarts, stateAfter, stepsOf } from "../solver/follow";
import { QuickCheck } from "../solver/QuickCheck";
import { useRescanInbox } from "../solver/rescanInbox";
import { matchesCube, useSavedCube } from "../solver/savedCube";
import { stageMarks } from "../solver/stageMarks";
import { caseName, faceColor, moveText, stageText, whiteFace } from "../solver/labels";

const button = "sp-btn";
const primaryButton = "sp-btn-primary";
const panel = "sp-card p-4";

/*
 * The panels beside the cube. A computer gets three columns: getting ready (or the plan) on
 * the left, the cube in the middle, choices (or this step) on the right. A tablet stacks both
 * groups beside the cube. A phone puts every panel in one column, in its own order.
 */
const SIDE =
  "flex flex-col gap-4 max-md:gap-3 md:col-start-2 md:row-span-2 md:row-start-1 xl:contents";
const LEFT =
  "flex flex-col gap-4 max-md:contents xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:self-start";
const RIGHT =
  "flex flex-col gap-4 max-md:contents xl:col-start-3 xl:row-span-2 xl:row-start-1 xl:self-start";
/** Big parts of a solve, after which a quick check is suggested. */
const CHECK_AFTER = new Set([
  "cross",
  "f2l",
  "beginner.cross",
  "beginner.corners",
  "beginner.edges",
]);

interface Following {
  start: CubeState;
  /** Moves from solved to `start`. */
  startMoves: Move[];
  plan: SolvePlan;
}

function restoreFollow(goal: GoalId): Following | null {
  const f = useSavedCube.getState().follow;
  if (!f || f.plan.goal !== goal) return null;
  // The cube may have changed since, while making a pattern for example.
  const cube = applyMoves(solvedState(), parseAlg(useSavedCube.getState().moves));
  if (!matchesCube(f, cube)) return null;
  const startMoves = parseAlg(f.start);
  return { start: applyMoves(solvedState(), startMoves), startMoves, plan: f.plan };
}

/** The page starts over for each goal, so nothing from one goal's plan reaches another. */
export function Solve() {
  const [params] = useSearchParams();
  const goal = ["pattern", "mosaic", "cube"].map((key) => params.get(key) ?? "").join("/");
  return <SolveForGoal key={goal} />;
}

function SolveForGoal() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  // The goal: solved, a pattern (?pattern=checkerboard), or one cube of a picture made of
  // several cubes (?mosaic=heart&cube=2).
  const patternKey = params.get("pattern");
  const mosaicKey = params.get("mosaic");
  const mosaic = mosaicKey ? mosaicById(`mosaic.${mosaicKey}`) : undefined;
  const mosaicCube = Number(params.get("cube") ?? "1");
  const tile = mosaic?.tiles[mosaicCube - 1];
  const pattern = tile
    ? { id: mosaicGoalId(mosaic, mosaicCube), moves: tile.moves }
    : patternKey
      ? patternById(`pattern.${patternKey}`)
      : undefined;
  const goal: GoalId = pattern ? `pattern:${pattern.id}` : "solved";
  // Back from a rescan: compare and update the saved cube first, so everything below
  // starts from the right place.
  const [rescan, setRescan] = useState<RescanView | null>(() => arriveFromRescan());
  const navigate = useNavigate();
  const location = useLocation();
  const [checking, setChecking] = useState(false);
  // The rescan's answer is shown now: done with it.
  useEffect(() => {
    if (rescan) useRescanInbox.getState().clear();
  }, [rescan]);
  const [store] = useState(() => {
    // A link like solve?setup=R%20U%20F' (from the Scan Lab) loads that cube.
    const linked = params.get("setup");
    const practiceId = params.get("practice");
    if (linked !== null) {
      try {
        if (practiceId && isPracticeId(practiceId)) {
          useSavedCube.getState().loadPractice(practiceId, linked);
        } else {
          useSavedCube.getState().loadScan(linked);
        }
      } catch {
        // Not moves we can read: keep the saved cube.
      }
    }
    return createCubeStore(applyMoves(solvedState(), parseAlg(useSavedCube.getState().moves)));
  });
  // The moves from solved at the last time the cube was set; turns since are the store's history.
  const base = useRef<Move[]>(parseAlg(useSavedCube.getState().moves));
  const fromScan = useSavedCube((s) => s.fromScan);
  const practice = useSavedCube((s) => s.practice);
  const method = useSolveSettings((s) => s.method);
  const setMethod = useSolveSettings((s) => s.setMethod);
  const cross = useSolveSettings((s) => s.cross);
  const setCross = useSolveSettings((s) => s.setCross);
  const arrowStyle = useCubeSettings((s) => s.arrowStyle);
  const [followingState, setFollowing] = useState<Following | null>(() => restoreFollow(goal));
  // A plan made for a different goal (another pattern, or solved) isn't used.
  const following = followingState?.plan.goal === goal ? followingState : null;
  const [cursor, setCursorState] = useState(() =>
    following ? (useSavedCube.getState().follow?.cursor ?? 0) : 0,
  );
  const [status, setStatus] = useState<"idle" | "solving" | "failed">("idle");
  const [scrambling, setScrambling] = useState(false);
  const [text, setText] = useState("");
  const [badMoves, setBadMoves] = useState(false);

  // Start the solver now, so its tables are ready by the time someone presses Solve.
  useEffect(() => void solver(), []);

  // The setup link has done its job: tidy it away, so a reload keeps later changes.
  useEffect(() => {
    if (params.get("setup") === null) return;
    const next = new URLSearchParams(params);
    next.delete("setup");
    next.delete("practice");
    setParams(next, { replace: true });
  }, [params, setParams]);

  // Remember every change to the cube.
  useEffect(
    () =>
      store.subscribe((now, before) => {
        if (now.history !== before.history) {
          useSavedCube.getState().setMoves([...base.current, ...now.history]);
        }
      }),
    [store],
  );

  /** Sets the cube to these moves from solved. */
  const setCube = (moves: Move[]) => {
    base.current = moves;
    store.getState().setState(applyMoves(solvedState(), moves));
    useSavedCube.getState().setMoves(moves);
  };
  const setCursor = (c: number) => {
    setCursorState(c);
    useSavedCube.getState().setCursor(c);
  };

  const steps = useMemo(() => (following ? stepsOf(following.plan) : []), [following]);
  const next = steps[cursor]?.move;
  // Mark the pieces the current step works on, for the whole step.
  const stageIndex = following ? stageAt(following.plan, cursor) : -1;
  const autoMarks = useMemo(
    () =>
      following && cursor < steps.length
        ? stageMarks(following.start, following.plan, stageIndex)
        : undefined,
    [following, stageIndex, cursor, steps.length],
  );
  const markedCount = autoMarks ? Object.keys(autoMarks).length : 0;

  /** Asks for a rescan: by camera, or typed in (both come back here). */
  const askRescan = (how: "scan" | "type") => {
    if (!following) return;
    const expected = [...following.startMoves, ...steps.slice(0, cursor).map((x) => x.move)];
    useRescanInbox.getState().ask(formatAlg(expected), `${location.pathname}${location.search}`);
    void navigate(how === "scan" ? "/scan?for=rescan" : "/scan/type?for=rescan");
  };

  // "Times done" on the algorithm pages: a stage counts when you reach its end (once per plan).
  const counted = useRef<{ plan: SolvePlan | null; done: Set<number> }>({
    plan: null,
    done: new Set(),
  });
  useEffect(() => {
    if (!following) return;
    const fresh = counted.current.plan !== following.plan;
    if (fresh) counted.current = { plan: following.plan, done: new Set() };
    // A pattern counts as made when you reach its end (for the Coach).
    const total = following.plan.stages.reduce((n, st) => n + st.moves.length, 0);
    if (following.plan.goal !== "solved" && cursor === total && total > 0) {
      if (!counted.current.done.has(-1) && !fresh) useLearnPrefs.getState().madePattern();
      counted.current.done.add(-1);
    }
    let end = 0;
    following.plan.stages.forEach((stage, i) => {
      end += stage.moves.length;
      if (cursor < end || stage.moves.length === 0 || counted.current.done.has(i)) return;
      counted.current.done.add(i);
      // Stages already done when the plan was loaded don't count.
      if (!fresh && cursor === end && stage.algIds.length > 0) {
        useLearnPrefs.getState().ran(stage.algIds);
      }
    });
  }, [following, cursor]);

  const forward = () => {
    if (!next) return;
    store.getState().doMoves([next]);
    setCursor(cursor + 1);
  };
  const back = () => {
    const last = steps[cursor - 1]?.move;
    if (!last) return;
    store.getState().doMoves([invertMove(last)]);
    setCursor(cursor - 1);
  };

  useEffect(() => {
    if (!following) return;
    const onKey = (e: KeyboardEvent) => {
      // The cube (marking by keyboard) or a row of choices already used this key.
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (checking || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        forward();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        back();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        askRescan("scan");
      } else if (e.key === "q" || e.key === "Q") {
        e.preventDefault();
        setChecking(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const doScramble = async () => {
    setScrambling(true);
    try {
      const { randomScrambleForEvent } = await import("cubing/scramble");
      setCube(parseAlg((await randomScrambleForEvent("333")).toString()));
    } finally {
      setScrambling(false);
    }
  };

  const doSolve = async () => {
    setStatus("solving");
    try {
      const start = store.getState().state;
      const cube = useSavedCube.getState().moves;
      const startMoves = parseAlg(cube);
      const use = (practice && practiceMethod(practice.id)) ?? method;
      const cfop = use === "cfop" || use === "cfop2";
      const plan = await askSolver((s) =>
        s.solve(start, {
          method: use,
          goal,
          startFace: cfop && cross === "any" ? "any" : whiteFace(),
          timeMs: 500,
        }),
      );
      // The cube changed while the solver was thinking: this plan is for the old one.
      if (useSavedCube.getState().moves !== cube) {
        setStatus("idle");
        return;
      }
      setFollowing({ start, startMoves, plan });
      setCursorState(0);
      useSavedCube.getState().setFollow({ start: formatAlg(startMoves), plan, cursor: 0 });
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  };

  /** After a rescan found a mistake: forget the fix, and plan again from the real cube. */
  const replan = (realSetup: string) => {
    setRescan(null);
    stopFollowing();
    setCube(parseAlg(realSetup));
    void doSolve();
  };

  /** Walks through a practice position's setup moves, from a solved cube. */
  const followSetup = (setup: string) => {
    const moves = parseAlg(setup);
    setCube([]);
    const start = solvedState();
    const plan = makePlan(method, goal, orientationOf(start), [
      { kind: "hold", moves: [], algIds: [] },
      { kind: "setup", moves, algIds: [] },
    ]);
    setFollowing({ start, startMoves: [], plan });
    setCursorState(0);
    useSavedCube.getState().setFollow({ start: "", plan, cursor: 0 });
  };

  const stopFollowing = () => {
    setFollowing(null);
    setCursorState(0);
    useSavedCube.getState().setFollow(null);
  };

  /** A fresh cube for the drill being practiced. */
  const newDrillCube = (id: string) => {
    tellIfFails(
      askSolver((s) => s.drill(id)).then((made) => {
        if (!made) return;
        stopFollowing();
        useSavedCube.getState().loadPractice(id, made.setup);
        setCube(parseAlg(useSavedCube.getState().moves));
      }),
    );
  };

  const patternName = tile
    ? t("patterns.mosaics.cubeOf", {
        name: t(`patterns.mosaics.names.${mosaicKey as "heart"}`),
        cube: mosaicCube,
        total: mosaic.tiles.length,
      })
    : pattern
      ? t(`patterns.names.${patternKey as "superflip"}`)
      : null;
  // A picture's cube shows its part on one face: how to hold it when it's made.
  const holdNote = tile
    ? t("patterns.mosaics.hold", {
        front: t(`colors.${faceColor(tile.front)}`),
        top: t(`colors.${faceColor(tile.top)}`),
      })
    : null;

  // A rescan's answer and the quick check go above everything else beside the cube.
  const notes = (
    <>
      {rescan && (
        <RescanCard
          view={rescan}
          onDismiss={() => setRescan(null)}
          onReplan={(setup) => replan(setup)}
        />
      )}
      {checking && following && (
        <QuickCheck
          expected={stateAfter(following.start, following.plan, cursor)}
          onClose={() => setChecking(false)}
          onRescan={() => {
            setChecking(false);
            askRescan("scan");
          }}
        />
      )}
    </>
  );

  return (
    <section aria-labelledby="solve-heading" className="flex flex-col gap-6 max-md:gap-3">
      <h1 id="solve-heading" className="sp-title">
        <GuideLink anchor="feature.solve">{t("solve.heading")}</GuideLink>
      </h1>
      {/* On a phone the intro goes to the end, so the cube and its buttons fit on screen. */}
      <p className="text-muted max-md:order-last md:-mt-4">{t("solve.intro")}</p>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 max-md:gap-3 md:grid-cols-[minmax(0,1fr)_24rem] md:grid-rows-[auto_1fr] xl:grid-cols-[20rem_minmax(0,1fr)_25rem] 2xl:grid-cols-[22rem_minmax(0,1fr)_27rem]">
        <div className={`${STICKY_STAGE} self-start md:col-start-1 md:row-start-1 xl:col-start-2`}>
          <div className="sp-card mx-auto w-full max-w-[min(100%,72dvh)]">
            <CubeView
              store={store}
              label={t("solve.cubeLabel")}
              interactive={!following}
              arrow={following ? (next ?? null) : null}
              arrowStyle={arrowStyle}
              highlightMove={following ? (next ?? null) : null}
              {...(autoMarks ? { autoMarks } : {})}
            />
          </div>
        </div>
        <div className="mx-auto w-full max-w-[min(100%,72dvh)] self-start max-md:order-last md:col-start-1 md:row-start-2 xl:col-start-2">
          <CubeTools />
        </div>
        {following ? (
          <FollowPanel
            following={following}
            cursor={cursor}
            marked={markedCount > 0}
            onNext={forward}
            onBack={back}
            onPlayStage={(end) => {
              store.getState().doMoves(steps.slice(cursor, end).map((s) => s.move));
              setCursor(end);
            }}
            onJump={(to) => {
              setCube([...following.startMoves, ...steps.slice(0, to).map((x) => x.move)]);
              setCursor(to);
            }}
            onRestart={stopFollowing}
            onRescan={askRescan}
            onQuickCheck={() => setChecking(true)}
            holdNote={holdNote}
            notes={notes}
          />
        ) : (
          <div className={SIDE}>
            <div className={LEFT}>
              {notes}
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
                  <button type="button" className={button} onClick={() => setCube([])}>
                    {t("cube.reset")}
                  </button>
                </div>
                {practice !== null && (
                  <div className="mt-3 flex flex-col gap-2 text-sm" data-testid="solve-practice">
                    <p className="font-medium">
                      {t("practice.note", {
                        name: practiceName(t, practice.id),
                        top: t(`colors.${faceColor("U")}`),
                        front: t(`colors.${faceColor("F")}`),
                        moves: practice.setup,
                      })}
                    </p>
                    <button
                      type="button"
                      className={`${button} self-start`}
                      onClick={() => followSetup(practice.setup)}
                    >
                      {t("practice.showSetup")}
                    </button>
                    {practice.id.startsWith("drill.") && (
                      <DrillTimer
                        key={practice.setup}
                        drillId={practice.id}
                        onNewCube={() => newDrillCube(practice.id)}
                      />
                    )}
                  </div>
                )}
                {fromScan !== null && (
                  <div className="mt-3 text-sm" data-testid="solve-loaded">
                    <p className="font-medium">
                      {t("solve.loaded", {
                        top: t(`colors.${faceColor("U")}`),
                        front: t(`colors.${faceColor("F")}`),
                      })}
                    </p>
                    <p className="mt-1 break-words text-muted">
                      {t("solve.loadedMoves", { moves: fromScan })}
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
                      className="sp-field min-w-0 flex-1 font-mono"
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

              <div className={panel}>
                <h2 className="font-semibold">{t("solve.goal")}</h2>
                {pattern && patternName ? (
                  <div className="mt-2 flex items-center gap-3">
                    {mosaic && tile ? (
                      <MosaicPicture
                        mosaic={mosaic}
                        picked={mosaicCube}
                        label={t("patterns.picture", { name: patternName })}
                        className="w-16 shrink-0"
                      />
                    ) : (
                      <CubeThumb
                        state={applyMoves(solvedState(), parseAlg(pattern.moves))}
                        label={t("patterns.picture", { name: patternName })}
                        className="size-16"
                      />
                    )}
                    <div className="flex flex-col gap-1">
                      <p data-testid="solve-goal">
                        {t("solve.goalPattern", { name: patternName })}
                      </p>
                      {holdNote && <p className="text-sm text-muted">{holdNote}</p>}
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
            </div>
            <div className={RIGHT}>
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

              <div className={STICKY_ACTIONS}>
                <button
                  type="button"
                  className={`${primaryButton} min-h-14 w-full text-lg`}
                  onClick={() => void doSolve()}
                  disabled={status === "solving"}
                >
                  {status === "solving" ? t("solve.solving") : t("solve.solveButton")}
                </button>
                {status === "failed" && (
                  <p role="alert" className="mt-2 text-danger">
                    {t("solve.failed")}
                  </p>
                )}
              </div>
            </div>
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
  onRescan,
  onQuickCheck,
  marked,
  notes,
  holdNote,
}: {
  following: Following;
  cursor: number;
  /** True if the cube shows marks on the pieces this step works on. */
  marked: boolean;
  onNext: () => void;
  onBack: () => void;
  onPlayStage: (end: number) => void;
  onJump: (cursor: number) => void;
  onRestart: () => void;
  onRescan: (how: "scan" | "type") => void;
  onQuickCheck: () => void;
  /** Rescan answers and the quick check, shown above this step. */
  notes: ReactNode;
  /** For one cube of a picture: how to hold it to show its part. */
  holdNote: string | null;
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
  // Just finished a big part (the cross, the first two layers, a Beginner layer): a good
  // time for a quick check (spec 5.3).
  const before = plan.stages[current - 1];
  const atBoundary =
    !done &&
    cursor === starts[current] &&
    before !== undefined &&
    before.kind !== stage.kind &&
    CHECK_AFTER.has(before.kind);
  // Setting up a practice position (not solving): no checks, and a different ending.
  const isSetup = plan.stages.some((s) => s.kind === "setup");

  return (
    <div className={SIDE} data-testid="solve-follow">
      <div className={LEFT}>
        <div className={`${panel} max-md:order-4`}>
          <p className="text-sm text-muted">
            {t(`methods.${plan.method}.name`)} · {t("solve.totalMoves", { count: plan.totalMoves })}
          </p>
          <p className="mt-1">{holdText.purpose}</p>
          {plan.method === "shortest" && (
            <p className="mt-1 text-sm text-muted">{t("solve.shortestNote")}</p>
          )}
        </div>

        <nav aria-label={t("solve.stagesLabel")} className={`${panel} max-md:order-3`}>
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
      </div>

      <div className={RIGHT}>
        {notes}
        <div
          className={`${panel} max-md:order-1`}
          aria-live="polite"
          data-testid="solve-stage"
          data-kind={stage.kind}
        >
          {done ? (
            <>
              <p className="text-xl font-bold text-success" data-testid="solve-done">
                {isSetup
                  ? t("practice.setUp")
                  : plan.goal === "solved"
                    ? t("solve.done")
                    : t("solve.patternDone")}
              </p>
              {holdNote && plan.goal !== "solved" && (
                <p className="mt-1" data-testid="solve-hold-note">
                  {holdNote}
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-sm text-muted">
                {t("solve.stageOf", { current: current + 1, total: plan.stages.length })}
              </p>
              <h2 className="text-xl font-bold">
                <GuideLink anchor="solve.follow">{text.title}</GuideLink>
              </h2>
              <p className="mt-1">{text.purpose}</p>
              {marked && (
                <p className="mt-1 text-sm text-muted" data-testid="solve-marked">
                  <GuideLink anchor="solve.marks">{t("solve.marked")}</GuideLink>
                </p>
              )}
              {stage.caseId && (
                <p className="mt-1 text-sm text-muted">
                  {t("solve.case", { name: caseName(t, stage.caseId) })}
                </p>
              )}
              {next && (
                <p className="mt-3 text-lg font-semibold" data-testid="solve-move-words">
                  {moveText(t, next)}{" "}
                  <span className="font-mono text-muted">({formatMove(next)})</span>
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
            {t("solve.moveOf", {
              current: Math.min(cursor + 1, steps.length),
              total: steps.length,
            })}
          </p>
        </div>

        {done && isSetup && (
          <button
            type="button"
            className={`${primaryButton} min-h-14 text-lg max-md:order-2`}
            onClick={onRestart}
          >
            {t("practice.solveNow")}
          </button>
        )}
        {!done && !isSetup && (
          <div className={`${panel} max-md:order-2`} data-testid="solve-check">
            <h2 className="font-semibold">
              <GuideLink anchor="solve.rescan">{t("solve.check.title")}</GuideLink>
            </h2>
            {atBoundary ? (
              <p
                className="mt-1 text-sm font-medium text-success"
                data-testid="solve-check-suggest"
              >
                {t("solve.check.suggest")}
              </p>
            ) : (
              <p className="mt-1 text-sm text-muted">{t("solve.check.help")}</p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => onRescan("scan")}>
                {t("solve.rescan.scan")}
              </button>
              <button type="button" className={button} onClick={onQuickCheck}>
                {t("solve.check.quick")}
              </button>
              <button type="button" className={button} onClick={() => onRescan("type")}>
                {t("solve.rescan.type")}
              </button>
            </div>
          </div>
        )}

        <div className={`flex flex-wrap gap-2 max-md:order-last ${STICKY_ACTIONS}`}>
          <button type="button" className={button} onClick={onBack} disabled={cursor === 0}>
            {t("solve.back")}
          </button>
          {next && (
            <button type="button" className={`${primaryButton} max-md:flex-1`} onClick={onNext}>
              {isRotation(next)
                ? `${t("solve.rotation")} (${formatMove(next)})`
                : t("solve.next", { move: formatMove(next) })}
            </button>
          )}
          {!done && cursor < stageEnd && (
            <button type="button" className={button} onClick={() => onPlayStage(stageEnd)}>
              {t("solve.playStage")}
            </button>
          )}
          <button type="button" className={`${button} max-md:hidden`} onClick={onRestart}>
            {t("solve.restart")}
          </button>
        </div>
        {/* On a phone, Start over sits lower down, away from the buttons you press all the time. */}
        <div className="max-md:order-5 md:hidden">
          <button type="button" className={button} onClick={onRestart}>
            {t("solve.restart")}
          </button>
        </div>
        <p className="text-sm text-muted max-md:hidden">{t("solve.keys")}</p>
      </div>
    </div>
  );
}

/** What a rescan found, in words, with how to hold the cube now. */
function RescanCard({
  view,
  onDismiss,
  onReplan,
}: {
  view: RescanView;
  onDismiss: () => void;
  onReplan: (realSetup: string) => void;
}) {
  const { t } = useTranslation();
  const moves = useSavedCube((s) => s.moves);
  const hold = orientationOf(applyMoves(solvedState(), parseAlg(moves)));
  const card = useRef<HTMLDivElement>(null);
  // Coming back from a rescan, the page may be scrolled anywhere: show the answer.
  useEffect(() => {
    // To the bottom of the screen (clear of the buttons): on a phone the cube covers the top.
    card.current?.scrollIntoView({ block: "end" });
  }, []);
  const message =
    view.kind === "on-track"
      ? t("solve.rescan.on-track")
      : view.kind === "ahead"
        ? t("solve.rescan.ahead", { count: view.count })
        : view.kind === "behind"
          ? t("solve.rescan.behind", { count: view.count })
          : view.kind === "mistake"
            ? view.wrongWay
              ? t("solve.rescan.wrongWay", { move: formatMove(view.wrongWay) })
              : t("solve.rescan.mistake", { count: view.count })
            : t("solve.rescan.different");
  return (
    <div
      ref={card}
      role="status"
      className={`${panel} scroll-mb-28 ${view.kind === "on-track" ? "border-success" : "border-accent"}`}
      data-testid="solve-rescan"
      data-kind={view.kind}
    >
      <p className={`text-lg font-semibold ${view.kind === "on-track" ? "text-success" : ""}`}>
        {message}
      </p>
      {view.kind !== "different" && (
        <p className="mt-1">
          {t("solve.rescan.hold", {
            top: t(`colors.${faceColor(hold.up)}`),
            front: t(`colors.${faceColor(hold.front)}`),
          })}
        </p>
      )}
      {!view.sure && <p className="mt-1 text-sm text-muted">{t("solve.rescan.unsure")}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {view.kind === "mistake" && (
          <button type="button" className={button} onClick={() => onReplan(view.realSetup)}>
            {t("solve.rescan.newPlan")}
          </button>
        )}
        <button type="button" className={button} onClick={onDismiss}>
          {t("solve.rescan.dismiss")}
        </button>
      </div>
    </div>
  );
}
