import type { Penalty } from "@solvepath/timer";
import { useTranslation } from "react-i18next";
import { GuideLink } from "../guide/GuideLink";

const PENALTIES: readonly Penalty[] = ["ok", "plus2", "dnf"];

/** OK, +2, DNF: the one in use is pressed. */
export function PenaltyButtons({
  penalty,
  onPenalty,
}: {
  penalty: Penalty;
  onPenalty: (penalty: Penalty) => void;
}) {
  const { t } = useTranslation();
  return (
    <div role="group" aria-labelledby="penalty-label" className="flex flex-wrap items-center gap-2">
      <span id="penalty-label" className="text-sm font-semibold">
        <GuideLink anchor="timer.penalties">{t("timer.penalty.label")}</GuideLink>
      </span>
      {PENALTIES.map((p) => (
        <button
          key={p}
          type="button"
          aria-pressed={penalty === p}
          onClick={() => onPenalty(p)}
          className={`min-h-11 min-w-14 rounded-xl px-3 font-semibold ${
            penalty === p
              ? "border-2 border-accent-line bg-accent text-on-accent"
              : "border-2 border-line bg-raised hover:bg-border"
          }`}
        >
          {t(`timer.penalty.${p}`)}
        </button>
      ))}
    </div>
  );
}
