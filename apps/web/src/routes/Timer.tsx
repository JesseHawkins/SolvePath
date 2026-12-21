/**
 * The speedcubing timer (spec 5.8, PLAN.md 9): scramble, hold to start, stats, chart,
 * sessions, split times, and saving to a file. Solves are saved on this device.
 */
import { applyMoves, facelets, parseAlg, solvedState } from "@solvepath/cube-core";
import {
  effectiveMs,
  formatSolve,
  formatTime,
  INSPECTION_MS,
  isBusy,
  type Penalty,
  type TimerResult,
  type TimerState,
} from "@solvepath/timer";
import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import { CubeThumb } from "../components/CubeThumb";
import { GuideLink } from "../guide/GuideLink";
import { StickerNet } from "../scan/StickerNet";
import { useActiveProfile } from "../settings/profiles";
import {
  addSession,
  addSolve,
  deleteSession,
  deleteSolve,
  ensureSession,
  exportAll,
  importData,
  listSessions,
  moveSolve,
  restoreSolve,
  SESSION_NAMES,
  sessionSolves,
  setPenalty,
  type SessionName,
  type SessionRecord,
  type SolveRecord,
} from "../timer/data";
import { PenaltyButtons } from "../timer/PenaltyButtons";
import { phaseIds } from "../timer/phases";
import { useScramble } from "../timer/scramble";
import {
  HOLD_CHOICES,
  PHASE_CHOICES,
  SCRAMBLE_KINDS,
  TIMER_METHODS,
  useTimerSettings,
} from "../timer/settings";
import { SolveDialog } from "../timer/SolveDialog";
import { StatsPanel } from "../timer/StatsPanel";
import { asTimed } from "../timer/timed";
import { TimeChart } from "../timer/TimeChart";
import { useTimer } from "../timer/useTimer";

const button = "sp-btn";
const panel = "sp-card p-4";
const select = "sp-field";
const LIST_PAGE = 50;

type Tone = "plain" | "holding" | "armed" | "inspect" | "late";
const TONE: Record<Tone, string> = {
  plain: "text-text",
  holding: "text-danger",
  armed: "text-success",
  inspect: "text-warning",
  late: "text-danger",
};

/** What the big clock shows, and in which color. */
function clockFace(state: TimerState, now: number, last: SolveRecord | null): [string, Tone] {
  const inspectStart =
    state.kind === "inspecting" ||
    ((state.kind === "holding" || state.kind === "armed") && state.inspectStart !== null)
      ? state.inspectStart
      : null;
  const tone: Tone =
    state.kind === "holding" ? "holding" : state.kind === "armed" ? "armed" : "inspect";
  if (inspectStart !== null) {
    const elapsed = Math.max(0, now - inspectStart);
    const left = Math.ceil((INSPECTION_MS - elapsed) / 1000);
    if (left > 0) return [String(left), state.kind === "inspecting" && left <= 3 ? "late" : tone];
    return ["+2", state.kind === "inspecting" ? "late" : tone];
  }
  switch (state.kind) {
    case "priming":
      return ["15", "inspect"];
    case "holding":
    case "armed":
      return ["0.00", tone];
    case "running":
      return [formatTime(Math.max(0, now - state.start)), "plain"];
    case "stopped":
      return [formatSolve(state.result.timeMs, state.result.penalty), "plain"];
    default:
      return [last ? formatSolve(last.time_ms, last.penalty) : "0.00", "plain"];
  }
}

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

const NO_SESSIONS: SessionRecord[] = [];

export function Timer() {
  const { t } = useTranslation();
  const settings = useTimerSettings();
  const sessionId = settings.sessionId;
  const setSettings = settings.set;

  const sessions = useLiveQuery(listSessions, []) ?? NO_SESSIONS;
  // Make sure there's a session to put solves in, also after this one is deleted.
  useEffect(() => {
    void ensureSession(sessionId).then((id) => {
      if (id !== sessionId) setSettings({ sessionId: id });
    });
  }, [sessionId, sessions, setSettings]);

  const solves = useLiveQuery(
    () => (sessionId ? sessionSolves(sessionId) : Promise.resolve([] as SolveRecord[])),
    [sessionId],
  );
  const list = useMemo(() => solves ?? [], [solves]);
  const timed = useMemo(() => asTimed(list), [list]);
  const sessionLabel = useCallback(
    (s: SessionRecord) =>
      t("timer.sessionName", { name: t(`timer.sessionNames.${s.name}`), number: s.number }),
    [t],
  );

  const { scramble, next: nextScramble } = useScramble(settings.scrambleKind);
  const [lastId, setLastId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [undo, setUndo] = useState<string | null>(null);
  const [shown, setShown] = useState(LIST_PAGE);

  const scrambleNow = useRef(scramble);
  useEffect(() => {
    scrambleNow.current = scramble;
  }, [scramble]);

  const onDone = useCallback(
    (result: TimerResult) => {
      if (!sessionId) return;
      void addSolve({
        session: sessionId,
        result,
        scramble: scrambleNow.current ?? "",
        scrambleKind: settings.scrambleKind,
        method: settings.method,
      }).then((saved) => setLastId(saved.id));
      nextScramble();
    },
    [sessionId, settings.scrambleKind, settings.method, nextScramble],
  );

  const timer = useTimer({
    options: { holdMs: settings.holdMs, inspection: settings.inspection, phases: settings.phases },
    sounds: settings.sounds,
    enabled: openId === null,
    onDone,
  });
  const { state, now, callout, press, release } = timer;
  const last = list.at(-1) ?? null;
  const lastSolve = lastId !== null && last?.id === lastId ? last : null;
  const [face, tone] = clockFace(state, now, last);
  const phases = phaseIds(settings.phases);
  const busy = isBusy(state);
  const focusing = settings.focus && busy;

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
    press();
  };
  const onPointerUp = (e: PointerEvent) => {
    if (openId !== null) return;
    if (e.target instanceof HTMLElement && e.target.closest("button, a, select, input")) return;
    release();
  };

  const remove = (id: string) => {
    void deleteSolve(id);
    setOpenId(null);
    setUndo(id);
  };
  useEffect(() => {
    if (!undo) return;
    const timeout = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(timeout);
  }, [undo]);

  const clock = (
    <>
      <p
        className={`text-center text-7xl font-bold tabular-nums sm:text-8xl ${TONE[tone]}`}
        data-testid="timer-time"
        data-state={state.kind}
      >
        {face}
      </p>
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
                  onPenalty={(p: Penalty) => void setPenalty(lastSolve.id, p)}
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
                <button
                  type="button"
                  className={button}
                  onClick={() => {
                    void restoreSolve(undo);
                    setUndo(null);
                  }}
                >
                  {t("timer.undo")}
                </button>
              </div>
            )}
          </div>
        </div>

        <aside className="flex flex-col gap-4 xl:col-start-3 xl:row-start-1">
          <SessionPanel
            sessions={sessions}
            current={sessionId}
            count={list.length}
            label={sessionLabel}
            onPick={(id) => setSettings({ sessionId: id })}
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
          onPenalty={(p) => void setPenalty(open.id, p)}
          onMove={(session) => {
            void moveSolve(open.id, session);
            setOpenId(null);
          }}
          onDelete={() => remove(open.id)}
          onClose={() => setOpenId(null)}
        />
      )}
    </section>
  );
}

function SessionPanel({
  sessions,
  current,
  count,
  label,
  onPick,
}: {
  sessions: readonly SessionRecord[];
  current: string | null;
  count: number;
  label: (s: SessionRecord) => string;
  onPick: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState<SessionName>("practice");
  const [confirming, setConfirming] = useState(false);
  const here = sessions.find((s) => s.id === current);
  return (
    <div className={`${panel} flex flex-col gap-3`} data-testid="timer-sessions">
      <label className="flex flex-col gap-1">
        <span className="font-semibold">
          <GuideLink anchor="timer.sessions">{t("timer.sessions.label")}</GuideLink>
        </span>
        <select
          className={select}
          value={current ?? ""}
          onChange={(e) => {
            setConfirming(false);
            onPick(e.target.value);
          }}
        >
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {label(s)}
            </option>
          ))}
        </select>
      </label>
      {adding ? (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-sm">
            {t("timer.sessions.name")}
            <select
              className={select}
              value={name}
              onChange={(e) => setName(e.target.value as SessionName)}
            >
              {SESSION_NAMES.map((n) => (
                <option key={n} value={n}>
                  {t(`timer.sessionNames.${n}`)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              className={button}
              onClick={() => {
                void addSession(name).then((s) => onPick(s.id));
                setAdding(false);
              }}
            >
              {t("timer.sessions.add")}
            </button>
            <button type="button" className={button} onClick={() => setAdding(false)}>
              {t("timer.sessions.cancel")}
            </button>
          </div>
        </div>
      ) : confirming && here ? (
        <div className="flex flex-col gap-2" role="alert">
          <p>{t("timer.sessions.confirm", { name: label(here), count })}</p>
          <div className="flex gap-2">
            <button
              type="button"
              className={button}
              onClick={() => {
                void deleteSession(here.id);
                setConfirming(false);
              }}
            >
              {t("timer.sessions.yes")}
            </button>
            <button type="button" className={button} onClick={() => setConfirming(false)}>
              {t("timer.sessions.keep")}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => setAdding(true)}>
            {t("timer.sessions.new")}
          </button>
          {sessions.length > 1 && (
            <button type="button" className={button} onClick={() => setConfirming(true)}>
              {t("timer.sessions.delete")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function TimerSettingsPanel() {
  const { t } = useTranslation();
  const s = useTimerSettings();
  const check = "size-5 accent-accent";
  return (
    <details className={panel} data-testid="timer-settings">
      <summary className="min-h-11 cursor-pointer content-center text-lg font-semibold">
        {t("timer.settings.title")}
      </summary>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <GuideLink anchor="settings.timer.hold">{t("timer.settings.hold")}</GuideLink>
          <select
            className={select}
            value={s.holdMs}
            onChange={(e) =>
              s.set({ holdMs: Number(e.target.value) as (typeof HOLD_CHOICES)[number] })
            }
          >
            {HOLD_CHOICES.map((ms) => (
              <option key={ms} value={ms}>
                {ms === 0
                  ? t("timer.settings.holdNone")
                  : t("timer.settings.holdSeconds", { seconds: ms / 1000 })}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <GuideLink anchor="settings.timer.phases">{t("timer.settings.phases")}</GuideLink>
          <select
            className={select}
            value={s.phases}
            onChange={(e) =>
              s.set({ phases: Number(e.target.value) as (typeof PHASE_CHOICES)[number] })
            }
          >
            {PHASE_CHOICES.map((n) => (
              <option key={n} value={n}>
                {t(`timer.settings.phases${n}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <GuideLink anchor="settings.timer.method">{t("timer.settings.method")}</GuideLink>
          <select
            className={select}
            value={s.method}
            onChange={(e) => s.set({ method: e.target.value as (typeof TIMER_METHODS)[number] })}
          >
            {TIMER_METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`timer.methods.${m}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <GuideLink anchor="settings.timer.scramble">{t("timer.settings.scramble")}</GuideLink>
          <select
            className={select}
            value={s.scrambleKind}
            onChange={(e) =>
              s.set({ scrambleKind: e.target.value as (typeof SCRAMBLE_KINDS)[number] })
            }
          >
            {SCRAMBLE_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`timer.settings.${k}`)}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className={check}
              checked={s.inspection}
              onChange={(e) => s.set({ inspection: e.target.checked })}
            />
            <GuideLink anchor="settings.timer.inspection">
              {t("timer.settings.inspection")}
            </GuideLink>
          </label>
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className={check}
              checked={s.sounds}
              disabled={!s.inspection}
              onChange={(e) => s.set({ sounds: e.target.checked })}
            />
            <GuideLink anchor="settings.timer.sounds">{t("timer.settings.sounds")}</GuideLink>
          </label>
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className={check}
              checked={s.focus}
              onChange={(e) => s.set({ focus: e.target.checked })}
            />
            <GuideLink anchor="settings.timer.focus">{t("timer.settings.focus")}</GuideLink>
          </label>
        </div>
      </div>
    </details>
  );
}

function DataPanel() {
  const { t } = useTranslation();
  const [message, setMessage] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const save = async () => {
    const data = await exportAll();
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `solvepath-times-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const load = async (picked: File) => {
    try {
      const summary = await importData(JSON.parse(await picked.text()) as unknown);
      setMessage(
        [
          t("timer.data.imported", { count: summary.solves }),
          summary.skipped > 0 ? t("timer.data.skipped", { count: summary.skipped }) : "",
        ]
          .join(" ")
          .trim(),
      );
    } catch {
      setMessage(t("timer.data.bad"));
    }
  };

  return (
    <div className={`${panel} flex flex-col gap-3`} data-testid="timer-data">
      <h2 className="text-lg font-semibold">
        <GuideLink anchor="timer.import-export">{t("timer.data.title")}</GuideLink>
      </h2>
      <p className="text-sm text-muted">{t("timer.data.help")}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => void save()}>
          {t("timer.data.export")}
        </button>
        <button type="button" className={button} onClick={() => file.current?.click()}>
          {t("timer.data.import")}
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json,.txt"
          className="sr-only"
          tabIndex={-1}
          aria-label={t("timer.data.import")}
          data-testid="timer-import"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            if (picked) void load(picked);
            e.target.value = "";
          }}
        />
      </div>
      {message && (
        <p role="status" data-testid="timer-data-message">
          {message}
        </p>
      )}
    </div>
  );
}
