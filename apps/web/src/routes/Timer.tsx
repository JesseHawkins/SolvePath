/**
 * The speedcubing timer (spec 5.8, PLAN.md 9): scramble, hold to start, stats, chart,
 * sessions, split times, and saving to a file. Solves are saved on this device.
 */
import { tellIfFails } from "../components/notice";
import { applyMoves, facelets, parseAlg, solvedState } from "@solvepath/cube-core";
import { effectiveMs, formatSolve, formatTime, type Penalty } from "@solvepath/timer";
import { useCallback, useMemo, useState, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import { CubeThumb } from "../components/CubeThumb";
import { GuideLink } from "../guide/GuideLink";
import { StickerNet } from "../scan/StickerNet";
import { useActiveProfile } from "../settings/profiles";
import { moveSolve, setPenalty, type SessionRecord } from "../timer/data";
import { PenaltyButtons } from "../timer/PenaltyButtons";
import { phaseIds } from "../timer/phases";
import { SolveDialog } from "../timer/SolveDialog";
import { ClockFace } from "../timer/ClockFace";
import { StatsPanel } from "../timer/StatsPanel";
import { TimeChart } from "../timer/TimeChart";
import { eventTime } from "../timer/useTimer";
import { DataPanel } from "../timer/DataPanel";
import { SessionPanel } from "../timer/SessionPanel";
import { TimerSettingsPanel } from "../timer/TimerSettingsPanel";
import { useTimerSession } from "../timer/useTimerSession";

const button = "sp-btn";
const panel = "sp-card p-4";
const LIST_PAGE = 50;

/** The colors of a cube as #rrggbb, for the flat picture. */
function useNetColors(scramble: string | null): string[] | null {
  const profile = useActiveProfile();
  return useMemo(() => {
    if (!scramble) return null;
    try {
      return facelets(applyMoves(solvedState(), parseAlg(scramble))).map(
        (f) => profile.displayColors[profile.scheme[f]],
      );
    } catch {
      return null;
    }
  }, [scramble, profile]);
}

export function Timer() {
  const { t } = useTranslation();
  const session = useTimerSession();
  const { settings, sessions, list, timed, scramble, nextScramble, busy, last, lastSolve } =
    session;
  const { openId, setOpenId, undo, remove, restore } = session;
  const { state, callout, press, release } = session.timer;
  const [shown, setShown] = useState(LIST_PAGE);
  const phases = phaseIds(settings.phases);
  const focusing = settings.focus && busy;
  const sessionLabel = useCallback(
    (s: SessionRecord) =>
      t("timer.sessionName", { name: t(`timer.sessionNames.${s.name}`), number: s.number }),
    [t],
  );

  const hint = (() => {
    switch (state.kind) {
      case "idle":
        return settings.inspection ? t("timer.hint.inspectIdle") : t("timer.hint.idle");
      case "priming":
        return t("timer.hint.inspecting");
      case "inspecting":
        return t("timer.hint.inspecting");
      case "holding":
        return t("timer.hint.holding");
      case "armed":
        return t("timer.hint.armed");
      case "running": {
        const phase = phases[state.marks.length];
        return phase && state.marks.length < phases.length - 1
          ? t("timer.hint.phase", { phase: t(`timer.phaseNames.${phase}`) })
          : t("timer.hint.running");
      }
      case "stopped":
        return t("timer.hint.stopped");
    }
  })();

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || openId !== null) return;
    if (e.target instanceof HTMLElement && e.target.closest("button, a, select, input")) return;
    e.preventDefault();
    try {
      // Keep getting this finger's events even if it slides off.
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Not a pointer the browser knows (it still works without).
    }
    press(eventTime(e.timeStamp));
  };
  const onPointerUp = (e: PointerEvent) => {
    if (openId !== null) return;
    if (e.target instanceof HTMLElement && e.target.closest("button, a, select, input")) return;
    release(eventTime(e.timeStamp));
  };

  const clock = (
    <>
      <ClockFace state={state} last={last} />
      <p className="text-center text-muted" data-testid="timer-hint">
        {hint}
      </p>
      {callout !== null &&
        (state.kind === "inspecting" || state.kind === "holding" || state.kind === "armed") && (
          <p className="text-center text-xl font-bold text-warning" data-testid="timer-callout">
            {t("timer.callout", { seconds: callout / 1000 })}
          </p>
        )}
    </>
  );

  const open = list.find((s) => s.id === openId) ?? null;
  const openNumber = open ? list.indexOf(open) + 1 : 0;
  const netColors = useNetColors(scramble);

  return (
    <section aria-labelledby="timer-heading" className="flex flex-col gap-6">
      <div>
        <h1 id="timer-heading" className="sp-title">
          <GuideLink anchor="feature.timer">{t("timer.heading")}</GuideLink>
        </h1>
        <p className="mt-2 text-muted">{t("timer.intro")}</p>
      </div>

      {/* A computer: the scramble on the left, the time in the middle, sessions and stats on
          the right. Narrower screens stack the scramble above the time. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[24rem_minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-4 xl:contents">
          <div
            className={`${panel} xl:col-start-1 xl:row-start-1 xl:self-start`}
            data-testid="timer-scramble"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">
                <GuideLink anchor="timer.scrambles">{t("timer.scramble.title")}</GuideLink>
              </h2>
              <button type="button" className={button} onClick={nextScramble} disabled={busy}>
                {t("timer.scramble.new")}
              </button>
            </div>
            <p className="mt-1 text-sm text-muted">{t("timer.scramble.help")}</p>
            <p
              className="mt-2 font-mono text-xl font-semibold break-words sm:text-2xl"
              data-testid="timer-scramble-text"
              aria-live="polite"
            >
              {scramble ?? t("timer.scramble.making")}
            </p>
            {scramble && netColors && (
              <div className="mt-3 flex items-center gap-4">
                <CubeThumb
                  state={applyMoves(solvedState(), parseAlg(scramble))}
                  label={t("timer.scramble.picture")}
                  className="size-24 shrink-0"
                />
                <StickerNet
                  colors={netColors}
                  label={t("timer.scramble.net")}
                  squareLabel={(position) => t("timer.scramble.square", { position })}
                  small
                />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-4 xl:col-start-2 xl:row-start-1">
            <div
              className={`${panel} flex min-h-56 cursor-pointer touch-none flex-col justify-center gap-2 select-none xl:min-h-[min(62dvh,36rem)] [&_[data-testid=timer-time]]:xl:text-9xl`}
              onPointerDown={onPointerDown}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              data-testid="timer-surface"
              aria-label={t("timer.surface")}
              role="group"
            >
              {!focusing && clock}
            </div>
            <p className="sr-only" aria-live="polite">
              {state.kind === "stopped"
                ? t("timer.result", {
                    time: formatSolve(state.result.timeMs, state.result.penalty),
                  })
                : ""}
            </p>

            {lastSolve && !busy && (
              <div
                className={`${panel} flex flex-wrap items-center gap-3`}
                data-testid="timer-last"
              >
                <span className="font-semibold">{t("timer.last")}</span>
                <PenaltyButtons
                  penalty={lastSolve.penalty}
                  onPenalty={(p: Penalty) => tellIfFails(setPenalty(lastSolve.id, p))}
                />
                <button type="button" className={button} onClick={() => remove(lastSolve.id)}>
                  {t("timer.delete")}
                </button>
              </div>
            )}
            {undo && (
              <div
                role="status"
                className={`${panel} flex items-center justify-between gap-3`}
                data-testid="timer-undo"
              >
                <span>{t("timer.deleted")}</span>
                <button type="button" className={button} onClick={restore}>
                  {t("timer.undo")}
                </button>
              </div>
            )}
          </div>
        </div>

        <aside className="flex flex-col gap-4 xl:col-start-3 xl:row-start-1">
          <SessionPanel
            sessions={sessions}
            current={session.sessionId}
            count={list.length}
            label={sessionLabel}
            onPick={(id) => settings.set({ sessionId: id })}
          />
          <div className={panel}>
            <StatsPanel solves={list} />
          </div>
        </aside>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-2">
        <div className={panel}>
          <h2 className="mb-2 text-lg font-semibold">
            <GuideLink anchor="timer.chart">{t("timer.chart.title")}</GuideLink>
          </h2>
          {list.length < 2 ? (
            <p className="text-muted">{t("timer.chart.need")}</p>
          ) : (
            <TimeChart
              solves={timed}
              label={t("timer.chart.label", {
                count: list.length,
                best: formatTime(Math.min(...timed.map(effectiveMs))),
                latest: last ? formatSolve(last.time_ms, last.penalty) : "",
              })}
              names={{
                times: t("timer.chart.times"),
                ao5: t("timer.stats.ao5"),
                ao12: t("timer.stats.ao12"),
              }}
            />
          )}
        </div>

        <div className={panel}>
          <h2 className="mb-2 text-lg font-semibold">{t("timer.list.title")}</h2>
          {list.length === 0 ? (
            <p className="text-muted">{t("timer.list.empty")}</p>
          ) : (
            <>
              <ol className="flex flex-wrap gap-2" data-testid="timer-list">
                {list
                  .map((s, i) => ({ s, number: i + 1 }))
                  .reverse()
                  .slice(0, shown)
                  .map(({ s, number }) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        className="sp-btn px-3 font-normal tabular-nums"
                        aria-label={t("timer.list.open", {
                          number,
                          time: formatSolve(s.time_ms, s.penalty),
                        })}
                        onClick={() => setOpenId(s.id)}
                      >
                        <span className="mr-2 text-sm text-muted">{number}.</span>
                        {formatSolve(s.time_ms, s.penalty)}
                      </button>
                    </li>
                  ))}
              </ol>
              {list.length > shown && (
                <button
                  type="button"
                  className={`${button} mt-3`}
                  onClick={() => setShown((n) => n + LIST_PAGE)}
                >
                  {t("timer.list.more")}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <TimerSettingsPanel />
      <DataPanel />

      {focusing && (
        <div
          className="fixed inset-0 z-50 flex touch-none flex-col items-center justify-center gap-3 bg-bg select-none"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          data-testid="timer-focus"
        >
          {clock}
        </div>
      )}

      {open && (
        <SolveDialog
          solve={open}
          number={openNumber}
          sessions={sessions}
          sessionLabel={sessionLabel}
          onPenalty={(p) => tellIfFails(setPenalty(open.id, p))}
          onMove={(session) => {
            tellIfFails(moveSolve(open.id, session));
            setOpenId(null);
          }}
          onDelete={() => remove(open.id)}
          onClose={() => setOpenId(null)}
        />
      )}
    </section>
  );
}
