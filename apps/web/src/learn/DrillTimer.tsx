/** Times a drill on the Solve page and saves each try (spec 5.7: time and success per drill). */
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { db } from "../data/db";
import { addDrillResult } from "./data";
import { seconds, TapClockButton, useTapClock } from "./TapClock";

const button =
  "min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border disabled:opacity-60";
const primary =
  "min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent disabled:opacity-60";

export function DrillTimer({ drillId, onNewCube }: { drillId: string; onNewCube: () => void }) {
  const { t } = useTranslation();
  const tap = useTapClock();
  const [saved, setSaved] = useState<boolean | null>(null);
  const record = useLiveQuery(async () => {
    const all = await db.drill_results.where("drill_id").equals(drillId).toArray();
    const made = all.filter((r) => r.success);
    return { count: made.length, best: Math.min(...made.map((r) => r.time_ms)) };
  }, [drillId]);
  const stopped = tap.clock.kind === "stopped" ? tap.clock.ms : null;
  const save = (worked: boolean) => {
    if (stopped === null) return;
    setSaved(worked);
    void addDrillResult(drillId, stopped, worked);
  };
  return (
    <div
      className="flex flex-col gap-2 rounded-xl border border-border p-3"
      data-testid="drill-timer"
    >
      <p className="font-semibold">{t("learn.drills.timeTitle")}</p>
      <p className="text-sm text-muted">{t("learn.drills.timeHelp")}</p>
      <TapClockButton tap={tap} small testId="drill-clock" />
      {stopped !== null && saved === null && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primary} onClick={() => save(true)}>
            {t("learn.drills.worked")}
          </button>
          <button type="button" className={button} onClick={() => save(false)}>
            {t("learn.drills.failed")}
          </button>
        </div>
      )}
      {saved !== null && stopped !== null && (
        <>
          <p role="status" className="font-semibold" data-testid="drill-saved">
            {saved
              ? t("learn.drills.saved", { time: seconds(stopped) })
              : t("learn.drills.savedMiss")}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} onClick={onNewCube}>
              {t("learn.drills.newCube")}
            </button>
            <button
              type="button"
              className={button}
              onClick={() => {
                tap.reset();
                setSaved(null);
              }}
            >
              {t("learn.drills.again")}
            </button>
          </div>
        </>
      )}
      <p className="text-sm" data-testid="drill-record">
        {record && record.count > 0
          ? t("learn.drills.record", { count: record.count, best: seconds(record.best) })
          : t("learn.drills.recordNone")}
      </p>
    </div>
  );
}
