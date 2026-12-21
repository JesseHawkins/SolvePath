/** The Solve page: get a cube ready, pick how to solve it, and follow the plan. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { mosaicById, mosaicGoalId, patternById } from "@solvepath/algs";
import { applyMoves, parseAlg, solvedState } from "@solvepath/cube-core";
import { type GoalId } from "@solvepath/solvers";
import { CubeThumb } from "../components/CubeThumb";
import { MosaicPicture } from "../components/MosaicPicture";
import { CubeTools } from "../cube3d/CubeTools";
import { CubeView } from "../cube3d/CubeView";
import { STICKY_ACTIONS, STICKY_STAGE } from "../components/phoneLayout";
import { GuideLink } from "../guide/GuideLink";
import { practiceName } from "../learn/names";
import { DrillTimer } from "../learn/DrillTimer";
import { useCubeSettings } from "../settings/cubeSettings";
import { CROSS_CHOICES, METHODS } from "../settings/solveSettings";
import { stateAfter } from "../solver/follow";
import { QuickCheck } from "../solver/QuickCheck";
import { faceColor } from "../solver/labels";
import { FollowPanel } from "../solver/FollowPanel";
import { LEFT, RIGHT, SIDE } from "../solver/layout";
import { RescanCard } from "../solver/RescanCard";
import { useSolvePlan } from "../solver/useSolvePlan";

const button = "sp-btn";
const primaryButton = "sp-btn-primary";
const panel = "sp-card p-4";

/** The page starts over for each goal, so nothing from one goal's plan reaches another. */
export function Solve() {
  const [params] = useSearchParams();
  const goal = ["pattern", "mosaic", "cube"].map((key) => params.get(key) ?? "").join("/");
  return <SolveForGoal key={goal} />;
}

function SolveForGoal() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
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
  const plan = useSolvePlan(goal);
  const { store, setCube, scrambling, doScramble, fromScan, practice } = plan;
  const { method, setMethod, cross, setCross, status } = plan;
  const { following, cursor, next, autoMarks, checking, setChecking, askRescan } = plan;
  const arrowStyle = useCubeSettings((s) => s.arrowStyle);
  const [text, setText] = useState("");
  const [badMoves, setBadMoves] = useState(false);
  const markedCount = autoMarks ? Object.keys(autoMarks).length : 0;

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
      {plan.rescan && (
        <RescanCard
          view={plan.rescan}
          onDismiss={() => plan.setRescan(null)}
          onReplan={plan.replan}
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
            onNext={plan.forward}
            onBack={plan.back}
            onPlayStage={plan.playTo}
            onJump={plan.jumpTo}
            onRestart={plan.stopFollowing}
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
                      onClick={() => plan.followSetup(practice.setup)}
                    >
                      {t("practice.showSetup")}
                    </button>
                    {practice.id.startsWith("drill.") && (
                      <DrillTimer
                        key={practice.setup}
                        drillId={practice.id}
                        onNewCube={() => plan.newDrillCube(practice.id)}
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
                  onClick={() => void plan.doSolve()}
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
