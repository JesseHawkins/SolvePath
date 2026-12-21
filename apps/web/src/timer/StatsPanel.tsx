/** The stats table for a session (spec 5.8): single, mo3, ao5 to ao1000, mean, spread. */
import {
  formatAverage,
  formatTime,
  personalBests,
  sessionStats,
  STAT_SIZE,
  effectiveMs,
} from "@solvepath/timer";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { GuideLink } from "../guide/GuideLink";
import type { SolveRecord } from "./data";
import { asTimed } from "./timed";

/** Kept as it is until the solves change: with thousands of solves, these take a while. */
export const StatsPanel = memo(function StatsPanel({ solves }: { solves: readonly SolveRecord[] }) {
  const { t } = useTranslation();
  const timed = asTimed(solves);
  const stats = sessionStats(timed);
  const lines = stats.lines.filter((l) => l.kind === "single" || stats.count >= STAT_SIZE[l.kind]);
  const bests = personalBests(timed).slice(-5).reverse();
  return (
    <div className="flex flex-col gap-3" data-testid="timer-stats">
      <h2 className="text-lg font-semibold">
        <GuideLink anchor="timer.stats">{t("timer.stats.title")}</GuideLink>
      </h2>
      {stats.count === 0 ? (
        <p className="text-muted">{t("timer.stats.none")}</p>
      ) : (
        <>
          <table className="w-full text-left tabular-nums">
            <thead className="text-sm text-muted">
              <tr>
                <th scope="col" className="font-medium">
                  {t("timer.stats.kind")}
                </th>
                <th scope="col" className="text-right font-medium">
                  {t("timer.stats.current")}
                </th>
                <th scope="col" className="text-right font-medium">
                  {t("timer.stats.best")}
                </th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.kind} data-testid={`stat-${line.kind}`}>
                  <th scope="row" className="py-0.5 font-normal">
                    {t(`timer.stats.${line.kind}`)}
                  </th>
                  <td className="text-right">
                    {line.kind === "single"
                      ? formatTime(line.current ?? 0)
                      : formatAverage(line.current)}
                  </td>
                  <td className="text-right font-semibold">
                    {line.kind === "single" ? formatTime(line.best ?? 0) : formatAverage(line.best)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {stats.count < 5 && (
            <p className="text-sm text-muted">
              {t("timer.stats.more", { count: 5 - stats.count })}
            </p>
          )}
          <dl className="grid grid-cols-3 gap-2 text-center tabular-nums">
            <div>
              <dt className="text-sm text-muted">{t("timer.stats.count")}</dt>
              <dd className="font-semibold" data-testid="stat-count">
                {stats.count}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted">{t("timer.stats.mean")}</dt>
              <dd className="font-semibold">{formatAverage(stats.mean)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">{t("timer.stats.deviation")}</dt>
              <dd className="font-semibold">{formatAverage(stats.deviation)}</dd>
            </div>
          </dl>
          {bests.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold">{t("timer.stats.bests")}</h3>
              <ul className="text-sm tabular-nums" data-testid="timer-bests">
                {bests.map((i) => (
                  <li key={solves[i]!.id}>
                    {t("timer.stats.bestItem", {
                      time: formatTime(effectiveMs(timed[i]!)),
                      number: i + 1,
                    })}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
});
