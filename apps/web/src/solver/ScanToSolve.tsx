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
  faceletString,
  formatAlg,
  ORIENTATIONS,
  parseAlg,
  solvedState,
  statesEqual,
  type CubeState,
} from "@solvepath/cube-core";
import { GuideLink } from "../guide/GuideLink";
import type { SourceKind } from "@solvepath/sources";
import { solver } from "./client";
import { useRescanInbox } from "./rescanInbox";

/**
 * Moves that make the real cube from a solved one, in the usual hold (white
 * on top and green in front, in the usual colors), or null if something
 * went wrong.
 */
export async function movesFromSolved(state: CubeState): Promise<string | null> {
  const setup = formatAlg(await solver().setupFor(state));
  const made = applyMoves(solvedState(), parseAlg(setup));
  return ORIENTATIONS.some((o) => statesEqual(applyMoves(state, o.rotation), made)) ? setup : null;
}

export function ScanToSolve({
  state,
  onSolve,
  rescan,
}: {
  state: CubeState;
  /** Called just before opening the Solve page (to save the cube's profile). */
  onSolve?: () => void;
  /** Set when this is a rescan for the Solve page: the cube goes back there to be checked. */
  rescan?: { source: SourceKind; sure: boolean };
}) {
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
    <div
      className="mt-3 flex flex-col gap-2 rounded-xl bg-raised p-3"
      data-testid="scan-confirm"
      data-real-cube={faceletString(state)}
    >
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
            onClick={() => {
              onSolve?.();
              if (rescan) {
                const inbox = useRescanInbox.getState();
                inbox.deliver({ source: rescan.source, setup, sure: rescan.sure });
                void navigate(inbox.returnTo);
              } else {
                void navigate(`/solve?setup=${encodeURIComponent(setup)}`);
              }
            }}
            data-testid="scan-to-solve"
          >
            {rescan ? t("solve.rescan.check") : t("scan.confirm.yes")}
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
