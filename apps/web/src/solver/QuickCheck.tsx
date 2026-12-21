/**
 * Quick check (PLAN.md 5.10): one picture of the side facing the camera (the user's B
 * side, since the camera looks at the cube from in front of the user), compared with
 * the plan. About two seconds. A match says "Looks right!"; anything else suggests a
 * full rescan.
 */
import { colorWord, facelets, type CubeState, type StickerColor } from "@solvepath/cube-core";
import { checkBackFace, knownColorsOf, type FaceCheck } from "@solvepath/vision";
import * as Comlink from "comlink";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { GuideLink } from "../guide/GuideLink";
import { useActiveProfile } from "../settings/profiles";
import { useThemeTokens } from "../theme/useThemeTokens";
import { grabFrame, savedMirror, useCamera, useFramePump } from "../vision/camera";
import { CameraMessage, CameraPicker } from "../vision/CameraControls";
import { drawCornerGuide, type CenterMark } from "../vision/drawGuide";
import { useVisionWorker } from "../vision/useVisionWorker";
import type { CornerWorkerFrame } from "../vision/worker";

const button = "sp-btn";
const primaryButton = "sp-btn-primary";

export function QuickCheck({
  expected,
  onClose,
  onRescan,
}: {
  /** The cube the plan expects now, in the hold the user is following. */
  expected: CubeState;
  onClose: () => void;
  onRescan: () => void;
}) {
  const { t } = useTranslation();
  const active = useActiveProfile();
  const tokens = useThemeTokens();
  const { attachVideo, video, status, deviceId, facing, choice, cameras, choose, start } =
    useCamera();
  const [frame, setFrame] = useState<CornerWorkerFrame | null>(null);
  const [check, setCheck] = useState<FaceCheck | null>(null);
  /** Reading broke: say we're not sure, and offer another try. */
  const broken = useCallback(() => setCheck({ match: null, seen: [] }), []);
  const vision = useVisionWorker(broken);
  /** The `begin` that started this check, or null: a new camera or cube starts it over. */
  const started = useRef<typeof begin | null>(null);
  const overlay = useRef<HTMLCanvasElement>(null);

  const labels = facelets(expected);
  const colorOf = (face: (typeof labels)[number]): StickerColor => active.scheme[face];
  const back = labels.slice(45, 54).map(colorOf);
  const backColor = colorOf(labels[49]!);
  const topColor = colorOf(labels[4]!);
  const word = (c: StickerColor) => t(`colors.${colorWord(active, c)}`);
  const backCamera = facing ? facing === "environment" : choice === "back";
  const mirrorPreview = !backCamera;

  const begin = useCallback(
    () =>
      vision().startCornerScan({
        mirrored: savedMirror(deviceId) ?? "unknown",
        knownColors: knownColorsOf(active),
        profile: active,
        mode: "auto",
        checkFace: { color: backColor, topColor },
      }),
    [vision, deviceId, active, backColor, topColor],
  );

  const onFrame = useCallback(
    async (v: HTMLVideoElement) => {
      const bitmap = await grabFrame(v);
      if (!bitmap) return;
      if (started.current !== begin) {
        started.current = begin;
        await begin();
      }
      const report = await vision().cornerFrame(
        Comlink.transfer(bitmap, [bitmap]),
        performance.now(),
      );
      if (!report) return;
      setFrame(report);
      if (report.step === "done") {
        const mirrored = savedMirror(deviceId) ?? "unknown";
        const shot = await vision().faceShot();
        setCheck(shot ? checkBackFace(shot, back, active, mirrored) : { match: null, seen: [] });
      }
    },
    [vision, deviceId, active, back, begin],
  );
  useFramePump(video, status === "on" && check === null, onFrame, broken);

  useEffect(() => {
    const canvas = overlay.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !frame) return;
    canvas.width = frame.width;
    canvas.height = frame.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (frame.step === "done") return;
    const lit = frame.aligned || frame.state === "countdown" || frame.state === "capturing";
    const mark = (c: StickerColor): CenterMark => ({
      color: active.displayColors[c],
      letter: word(c).charAt(0).toUpperCase(),
    });
    drawCornerGuide(ctx, frame, mark(backColor), mark(topColor), null, lit, mirrorPreview, tokens);
    // `word` only reads the text file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame, tokens, mirrorPreview, active, backColor, topColor]);

  const again = () => {
    setCheck(null);
    setFrame(null);
    started.current = null;
  };

  const hint =
    frame && frame.hint
      ? t(`scan.corner.hint.${frame.hint}`, { color: word(backColor), top: word(topColor) })
      : t("quickCheck.hold", { color: word(backColor), top: word(topColor) });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-check-title"
      className="fixed inset-0 z-50 overflow-auto bg-bg/95 p-4"
      data-testid="quick-check"
    >
      <div className="mx-auto flex max-w-xl flex-col gap-3">
        <h2 id="quick-check-title" className="text-2xl font-bold">
          <GuideLink anchor="solve.quick-check">{t("quickCheck.title")}</GuideLink>
        </h2>
        <p>{t("quickCheck.help", { color: word(backColor), top: word(topColor) })}</p>
        {check === null ? (
          <>
            <div className="relative overflow-hidden sp-card" data-testid="quick-check-view">
              <div className={mirrorPreview ? "-scale-x-100" : undefined}>
                <video ref={attachVideo} playsInline muted className="block w-full" />
                <canvas
                  ref={overlay}
                  className="pointer-events-none absolute inset-0 h-full w-full"
                />
              </div>
              {status !== "on" && (
                <div className="flex min-h-48 items-center justify-center p-6 text-center">
                  <CameraMessage status={status} onStart={() => void start()} />
                </div>
              )}
            </div>
            <p aria-live="polite" className="text-lg font-semibold" data-testid="quick-check-hint">
              {hint}
            </p>
            <details className="sp-card p-3">
              <summary className="cursor-pointer font-semibold">{t("scanPage.settings")}</summary>
              <div className="mt-2">
                <CameraPicker choice={choice} cameras={cameras} onChoose={choose} />
              </div>
            </details>
          </>
        ) : (
          <div
            role="status"
            className="sp-card p-4"
            data-testid="quick-check-result"
            data-match={String(check.match)}
          >
            <p className={`text-xl font-bold ${check.match === true ? "text-success" : ""}`}>
              {check.match === true
                ? t("quickCheck.right")
                : check.match === false
                  ? t("quickCheck.different")
                  : t("quickCheck.unsure")}
            </p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {check?.match === false && (
            <button type="button" className={primaryButton} onClick={onRescan}>
              {t("solve.rescan.scan")}
            </button>
          )}
          {check !== null && check.match !== true && (
            <button type="button" className={button} onClick={again}>
              {t("quickCheck.again")}
            </button>
          )}
          <button
            type="button"
            className={check?.match === true ? primaryButton : button}
            onClick={onClose}
          >
            {check?.match === true ? t("quickCheck.carryOn") : t("quickCheck.close")}
          </button>
        </div>
      </div>
    </div>
  );
}
