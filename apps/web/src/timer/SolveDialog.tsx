/** One solve, opened from the list: its details, penalty, session, and delete (spec 5.8). */
import { formatSolve, formatTime, type Penalty } from "@solvepath/timer";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { GuideLink } from "../guide/GuideLink";
import type { SessionRecord, SolveRecord } from "./data";
import { phaseIds } from "./phases";
import { PenaltyButtons } from "./PenaltyButtons";

const button =
  "min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border disabled:opacity-60";

export function SolveDialog({
  solve,
  number,
  sessions,
  sessionLabel,
  onPenalty,
  onMove,
  onDelete,
  onClose,
}: {
  solve: SolveRecord;
  number: number;
  sessions: readonly SessionRecord[];
  sessionLabel: (s: SessionRecord) => string;
  onPenalty: (penalty: Penalty) => void;
  onMove: (session: string) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const names = phaseIds(solve.phase_splits.length);
  const date = new Date(solve.created_at).toLocaleString(i18n.language, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="solve-dialog-title"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-bg/90 p-4"
      data-testid="solve-dialog"
    >
      <div className="flex w-full max-w-md flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
        <h2 id="solve-dialog-title" className="text-xl font-bold">
          {t("timer.detail.title", { number })}
        </h2>
        <p className="text-4xl font-bold tabular-nums">
          {formatSolve(solve.time_ms, solve.penalty)}
        </p>
        <p className="text-sm text-muted">{t("timer.detail.when", { date })}</p>
        <PenaltyButtons penalty={solve.penalty} onPenalty={onPenalty} />
        <div>
          <h3 className="text-sm font-semibold">{t("timer.detail.scramble")}</h3>
          <p className="font-mono text-sm break-words">
            {solve.scramble || t("timer.detail.noScramble")}
          </p>
        </div>
        {names.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold">
              <GuideLink anchor="timer.phases">{t("timer.detail.splits")}</GuideLink>
            </h3>
            <ul className="text-sm tabular-nums">
              {names.map((id, i) => (
                <li key={id}>
                  {t(`timer.phaseTitles.${id}`)}: {formatTime(solve.phase_splits[i] ?? 0)}
                </li>
              ))}
            </ul>
          </div>
        )}
        {solve.inspection_ms !== null && (
          <p className="text-sm">
            {t("timer.detail.inspection", { seconds: (solve.inspection_ms / 1000).toFixed(1) })}
          </p>
        )}
        <p className="text-sm">
          {t("timer.detail.method", { method: t(`timer.methods.${solve.method}`) })}
        </p>
        {sessions.length > 1 && (
          <label className="flex flex-col gap-1 text-sm">
            {t("timer.detail.move")}
            <select
              className="min-h-11 rounded-xl border border-border bg-raised px-3 text-base"
              value={solve.session}
              onChange={(e) => onMove(e.target.value)}
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {sessionLabel(s)}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} onClick={onDelete}>
            {t("timer.delete")}
          </button>
          <button ref={close} type="button" className={`${button} ml-auto`} onClick={onClose}>
            {t("timer.detail.close")}
          </button>
        </div>
      </div>
    </div>
  );
}
