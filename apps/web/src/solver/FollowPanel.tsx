/** Following a plan: its steps, this step in words, and the buttons. */
import { type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatMove } from "@solvepath/cube-core";
import { STICKY_ACTIONS } from "../components/phoneLayout";
import { GuideLink } from "../guide/GuideLink";
import { isRotation, stageAt, stageStarts, stepsOf } from "./follow";
import { caseName, moveText, stageText } from "./labels";
import { LEFT, RIGHT, SIDE } from "./layout";
import type { Following } from "./useSolvePlan";

const button = "sp-btn";
const primaryButton = "sp-btn-primary";
const panel = "sp-card p-4";
/** Big parts of a solve, after which a quick check is suggested. */
const CHECK_AFTER = new Set([
  "cross",
  "f2l",
  "beginner.cross",
  "beginner.corners",
  "beginner.edges",
]);

export function FollowPanel({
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
