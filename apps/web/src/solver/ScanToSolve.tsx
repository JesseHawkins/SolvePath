/**
 * The bridge from a scan to the Solve page. The user checks the scanned cube
 * against their real one. We work out moves that make the same cube from a
 * solved one (every cube state comes from solved by real moves), show them
 * as text, and open Solve with them in the link.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import {
  applyMoves,
  asSeen,
  formatAlg,
  invertMoves,
  parseAlg,
  solvedState,
  statesEqual,
  type CubeState,
} from "@solvepath/cube-core";
import { GuideLink } from "../guide/GuideLink";
import { solver } from "./client";

/** Moves that make `state` (as seen) from a solved cube, or null if something went wrong. */
export async function movesFromSolved(state: CubeState): Promise<string | null> {
  const plan = await solver().solve(state, { method: "shortest", timeMs: 100 });
  const setup = formatAlg(invertMoves(plan.stages.flatMap((s) => s.moves)));
  const made = applyMoves(solvedState(), parseAlg(setup));
  return statesEqual(made, asSeen(state)) ? setup : null;
}

export function ScanToSolve({ state }: { state: CubeState }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // The answer, kept with the cube it's for (so a new scan never shows old moves).
  const [found, setFound] = useState<{ state: CubeState; setup: string | null } | null>(null);
  const setup = found?.state === state ? found.setup : undefined;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    movesFromSolved(state)
      .then((moves) => live && setFound({ state, setup: moves }))
      .catch(() => live && setFound({ state, setup: null }));
    return () => {
      live = false;
    };
  }, [state]);

  return (
    <div className="mt-3 flex flex-col gap-2 rounded-xl bg-raised p-3" data-testid="scan-confirm">
      <h3 className="font-semibold">
        <GuideLink anchor="solve.from-scan">{t("scan.confirm.title")}</GuideLink>
      </h3>
      <p className="text-sm">{t("scan.confirm.help")}</p>
      {setup === undefined && <p className="text-sm text-muted">{t("scan.confirm.working")}</p>}
      {setup === null && <p className="text-sm text-danger">{t("solve.failed")}</p>}
      {typeof setup === "string" && (
        <>
          <button
            type="button"
            className="min-h-11 self-start rounded-xl bg-accent px-5 font-semibold text-on-accent"
            onClick={() => void navigate(`/solve?setup=${encodeURIComponent(setup)}`)}
          >
            {t("scan.confirm.yes")}
          </button>
          <label htmlFor="scan-setup" className="text-sm font-medium">
            {t("scan.confirm.moves")}
          </label>
          <textarea
            id="scan-setup"
            readOnly
            value={setup}
            rows={2}
            className="rounded-xl border border-border bg-surface p-2 font-mono text-sm"
            data-testid="scan-setup"
          />
          <button
            type="button"
            className="min-h-11 self-start rounded-xl bg-surface px-4 font-semibold hover:bg-border"
            onClick={() => void navigator.clipboard.writeText(setup).then(() => setCopied(true))}
          >
            {copied ? t("benchmark.copied") : t("scan.confirm.copy")}
          </button>
        </>
      )}
    </div>
  );
}
