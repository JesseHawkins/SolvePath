/** The answer after a rescan. */
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { applyMoves, formatMove, orientationOf, parseAlg, solvedState } from "@solvepath/cube-core";
import { type RescanView } from "./arrival";
import { useSavedCube } from "./savedCube";
import { faceColor } from "./labels";

const button = "sp-btn";
const panel = "sp-card p-4";

/** What a rescan found, in words, with how to hold the cube now. */
export function RescanCard({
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
