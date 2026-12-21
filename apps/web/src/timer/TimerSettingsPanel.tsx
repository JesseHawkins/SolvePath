/** The timer's settings. */
import { useTranslation } from "react-i18next";
import { GuideLink } from "../guide/GuideLink";
import {
  HOLD_CHOICES,
  PHASE_CHOICES,
  SCRAMBLE_KINDS,
  TIMER_METHODS,
  useTimerSettings,
} from "./settings";

const panel = "sp-card p-4";
const select = "sp-field";

export function TimerSettingsPanel() {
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
