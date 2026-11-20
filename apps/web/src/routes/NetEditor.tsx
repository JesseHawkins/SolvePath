/**
 * Type in your cube (the manual net editor, M4): for when the camera can't read it.
 * Pick a color, tap squares to match your cube. The middle squares never move, so
 * they're set already. The result is checked like a scan (diagnoseFacelets), then
 * goes to Solve the same way a scan does: as moves that make it from a solved cube.
 */
import {
  colorWord,
  diagnoseFacelets,
  applyMoves,
  FACES,
  facelets,
  normalizeOrientation,
  parseAlg,
  solvedState,
  type CubeProblem,
  type Face,
} from "@solvepath/cube-core";
import { poppedFromFacelets } from "@solvepath/vision";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { STICKY_ACTIONS } from "../components/phoneLayout";
import { GuideLink } from "../guide/GuideLink";
import { poppedFixText } from "../scan/poppedFix";
import { StickerNet } from "../scan/StickerNet";
import { useActiveProfile } from "../settings/profiles";
import { useRescanInbox } from "../solver/rescanInbox";
import { ScanToSolve } from "../solver/ScanToSolve";

const button =
  "min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border disabled:opacity-60";

/** How many problems to list at once (the first ones are the ones to fix first). */
const SHOW_PROBLEMS = 3;

export function NetEditor() {
  const { t } = useTranslation();
  const profile = useActiveProfile();
  const [params] = useSearchParams();
  const expected = useRescanInbox((s) => s.expected);
  const returnTo = useRescanInbox((s) => s.returnTo);
  // A rescan starts from where the Solve page expects the cube: change what's different.
  const rescan = params.get("for") === "rescan" && expected !== null;
  const [labels, setLabels] = useState<Face[]>(() =>
    rescan
      ? facelets(normalizeOrientation(applyMoves(solvedState(), parseAlg(expected))).state)
      : facelets(solvedState()),
  );
  const [brush, setBrush] = useState<Face>("U");
  const word = (f: Face) => t(`colors.${colorWord(profile, profile.scheme[f])}`);
  const hex = (f: Face) => profile.displayColors[profile.scheme[f]];

  const diagnosis = useMemo(() => diagnoseFacelets(labels), [labels]);

  const problemText = (p: CubeProblem) => {
    if (p.kind === "color-count") {
      return t("netEditor.problem.color-count", { color: word(p.face), count: p.count });
    }
    if (p.kind === "wrong-sticker-count" || p.kind === "centers") return t("solve.failed");
    return t(`netEditor.problem.${p.kind}`);
  };
  const popped =
    !diagnosis.ok &&
    diagnosis.problems.some(
      (p) =>
        p.kind === "twisted-corner" || p.kind === "flipped-edge" || p.kind === "swapped-pieces",
    );
  // Only when nothing else is wrong: then the same fix a scan would suggest.
  const fix = useMemo(
    () =>
      !diagnosis.ok && diagnosis.problems.every((p) => p.kind !== "color-count")
        ? poppedFromFacelets(labels)
        : null,
    [diagnosis, labels],
  );
  const fixWords = popped && fix ? poppedFixText(fix, word) : null;

  return (
    <section aria-labelledby="net-heading" className="flex flex-col gap-4 max-md:gap-3">
      <h1 id="net-heading" className="text-3xl font-bold max-md:text-2xl">
        <GuideLink anchor="scan.net-editor">{t("netEditor.title")}</GuideLink>
      </h1>
      {rescan && (
        <p className="rounded-2xl border border-accent bg-surface p-3" data-testid="net-rescan">
          {t("netEditor.rescan")}
        </p>
      )}
      <p className="text-muted">{t("netEditor.help", { top: word("U"), front: word("F") })}</p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex flex-col gap-3 rounded-3xl border border-border bg-surface p-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">{t("netEditor.colors")}</legend>
            <div className="flex flex-wrap gap-2">
              {FACES.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={brush === f}
                  aria-label={t("netEditor.paint", { color: word(f) })}
                  onClick={() => setBrush(f)}
                  className={`size-11 rounded-xl border border-border ${
                    brush === f ? "ring-4 ring-focus" : ""
                  }`}
                  style={{ backgroundColor: hex(f) }}
                  data-face={f}
                />
              ))}
            </div>
          </fieldset>
          <StickerNet
            colors={labels.map(hex)}
            label={t("netEditor.netLabel")}
            squareLabel={(pos) =>
              t("netEditor.square", {
                number: (pos % 9) + 1,
                color: word(FACES[Math.floor(pos / 9)]!),
                now: word(labels[pos]!),
              })
            }
            onTap={(pos) => setLabels((l) => l.map((v, i) => (i === pos ? brush : v)))}
            pointed={fixWords && fix ? fix.positions : []}
            testId="net-editor"
          />
          <button
            type="button"
            className={`${button} self-start`}
            onClick={() => setLabels(facelets(solvedState()))}
          >
            {t("netEditor.solved")}
          </button>
        </div>
        <div className="flex flex-col gap-3">
          <div aria-live="polite" className="rounded-3xl border border-border bg-surface p-4">
            {diagnosis.ok ? (
              <p className="font-semibold text-success" data-testid="net-ok">
                {t("netEditor.ok")}
              </p>
            ) : (
              <ul className="flex list-disc flex-col gap-1 pl-5" data-testid="net-problems">
                {diagnosis.problems.slice(0, SHOW_PROBLEMS).map((p, i) => (
                  <li key={i}>{problemText(p)}</li>
                ))}
              </ul>
            )}
            {fixWords && (
              <div className="mt-2 flex flex-col gap-1" data-testid="net-popped-fix">
                <p className="text-sm">{t("scanPage.popped.anyOne")}</p>
                <p className="font-semibold">
                  {fixWords.key === "scanPage.popped.twist" && t(fixWords.key, fixWords.values)}
                  {fixWords.key === "scanPage.popped.flip" && t(fixWords.key, fixWords.values)}
                  {fixWords.key === "scanPage.popped.swap" && t(fixWords.key, fixWords.values)}
                </p>
                <p className="text-sm">{t("scanPage.popped.thenType")}</p>
              </div>
            )}
            {popped && (
              <p className="mt-2 text-sm">
                <GuideLink anchor="help.popped-cube">{t("scanPage.popped.fix")}</GuideLink>
              </p>
            )}
          </div>
          {diagnosis.ok && (
            <ScanToSolve
              state={diagnosis.state}
              {...(rescan ? { rescan: { source: "manual" as const, sure: true } } : {})}
            />
          )}
          <div className={`flex flex-wrap gap-2 max-md:order-last ${STICKY_ACTIONS}`}>
            <Link
              to={rescan ? returnTo : "/scan"}
              className={`${button} flex items-center max-md:flex-1`}
            >
              {rescan ? t("solve.rescan.back") : t("netEditor.back")}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
