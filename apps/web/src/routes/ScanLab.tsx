/**
 * Scan Lab: an early, rough test of reading a real cube with the camera
 * (M2 vision spike). The polished scan screen comes in M4.
 */
import {
  applyMoves,
  DEFAULT_PROFILE,
  FACES,
  faceletString,
  parseAlg,
  solvedState,
  type CubeState,
  type Face,
  type StickerColor,
} from "@solvepath/cube-core";
import {
  hexToOklab,
  nameScannedColors,
  realCube,
  sameCube,
  type CaptureMode,
  type Lab,
} from "@solvepath/vision";
import * as Comlink from "comlink";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { STICKY_ACTIONS_LG, STICKY_STAGE_LG } from "../components/phoneLayout";
import { GuideLink } from "../guide/GuideLink";
import { ScanToSolve } from "../solver/ScanToSolve";
import { drawCornerGuide, type CenterMark } from "../vision/drawGuide";
import { CameraMessage, CameraPicker } from "../vision/CameraControls";
import { CubeNet, FaceSwatch } from "../vision/ScanPictures";
import { useVisionWorker } from "../vision/useVisionWorker";
import { useThemeTokens } from "../theme/useThemeTokens";
import { grabFrame, saveMirror, savedMirror, useCamera, useFramePump } from "../vision/camera";
import type { CornerWorkerFrame } from "../vision/worker";

const button =
  "min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border disabled:opacity-60";
const primaryButton =
  "min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent disabled:opacity-60";

/** The standard colors, for telling a flipped picture apart without calibrating. */
const KNOWN_COLORS = Object.fromEntries(
  FACES.map((f) => [f, hexToOklab(DEFAULT_PROFILE.displayColors[DEFAULT_PROFILE.scheme[f]])]),
) as Record<Face, Lab>;

type FlipSetting = "auto" | "normal" | "flipped";
/** Two corners (three faces in each picture), or six sides one at a time. */
type ScanMethod = "corners" | "faces";
type Calibration =
  | { step: "idle" }
  | { step: "countdown"; left: number }
  | { step: "moving" }
  | { step: "done"; message: string };

const MIRROR_PREVIEW_KEY = "solvepath.scan.mirrorPreview";
const MIRROR_PREVIEW_BACK_KEY = "solvepath.scan.mirrorPreview.back";
const CAPTURE_MODE_KEY = "solvepath.scan.captureMode";
const METHOD_KEY = "solvepath.scan.method";
const ALWAYS_EXTRA_KEY = "solvepath.scan.alwaysExtra";
const CALIBRATION_SECONDS = 3;
const CALIBRATION_FRAMES = 30;

export function ScanLab() {
  const { t } = useTranslation();
  const {
    attachVideo,
    video: cameraVideo,
    status: cameraStatus,
    deviceId,
    facing,
    cameras,
    choice: cameraChoice,
    choose: chooseCamera,
    start: startCamera,
    stop: stopCamera,
  } = useCamera();
  const vision = useVisionWorker();
  const [scanning, setScanning] = useState(false);
  const [frame, setFrame] = useState<CornerWorkerFrame | null>(null);
  const [faces, setFaces] = useState<{ label: string; colors: Lab[] }[]>([]);
  const [alwaysExtra, setAlwaysExtra] = useState(
    () => localStorage.getItem(ALWAYS_EXTRA_KEY) === "true",
  );
  /** The finished two-corner scan's numbers, to copy when a scan goes wrong. */
  const [scanData, setScanData] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [method, setMethodState] = useState<ScanMethod>(() =>
    localStorage.getItem(METHOD_KEY) === "faces" ? "faces" : "corners",
  );
  const [msAverage, setMsAverage] = useState<number | null>(null);
  // A back camera looks away from you, so its picture isn't shown like a mirror (unless you ask).
  const backCamera = facing ? facing === "environment" : cameraChoice === "back";
  const previewKey = backCamera ? MIRROR_PREVIEW_BACK_KEY : MIRROR_PREVIEW_KEY;
  const [mirrorChoices, setMirrorChoices] = useState(() => ({
    [MIRROR_PREVIEW_KEY]: localStorage.getItem(MIRROR_PREVIEW_KEY) !== "false",
    [MIRROR_PREVIEW_BACK_KEY]: localStorage.getItem(MIRROR_PREVIEW_BACK_KEY) === "true",
  }));
  const mirrorPreview = mirrorChoices[previewKey] ?? !backCamera;
  const setMirrorPreview = (on: boolean) => {
    setMirrorChoices((m) => ({ ...m, [previewKey]: on }));
    localStorage.setItem(previewKey, String(on));
  };
  const [mode, setModeState] = useState<CaptureMode>(() =>
    localStorage.getItem(CAPTURE_MODE_KEY) === "manual" ? "manual" : "auto",
  );
  /** Counts captures, so the flash plays once per picture. */
  const [flashes, setFlashes] = useState(0);
  const [notLined, setNotLined] = useState(false);
  const tokens = useThemeTokens();
  const captureButton = useRef<HTMLButtonElement>(null);
  // The user's choice; if they haven't chosen, use what we saved for this camera.
  const [flipChoice, setFlip] = useState<FlipSetting | null>(null);
  const saved = savedMirror(deviceId);
  const flip: FlipSetting = flipChoice ?? (saved === null ? "auto" : saved ? "flipped" : "normal");
  const [calibration, setCalibration] = useState<Calibration>({ step: "idle" });
  /** "Check the scan": the cube to make. `chained`: its moves start from the last one. */
  const [target, setTarget] = useState<{
    alg: string;
    state: CubeState;
    chained: boolean;
  } | null>(null);
  /** Checks in a row (chained "Give me moves"): how many scans matched, of how many. */
  const [tally, setTally] = useState({ right: 0, total: 0 });
  const overlay = useRef<HTMLCanvasElement>(null);
  const calibrationFrames = useRef(0);

  const startScan = useCallback(async () => {
    setFaces([]);
    setFrame(null);
    setMsAverage(null);
    setNotLined(false);
    setScanData(null);
    setCopied(false);
    const options = {
      mirrored: flip === "auto" ? ("unknown" as const) : flip === "flipped",
      knownColors: KNOWN_COLORS,
      mode,
    };
    // Both ways use the same steps: "Six sides" starts where low light switches to.
    await vision.startCornerScan(
      method === "corners"
        ? { ...options, alwaysAskExtra: alwaysExtra }
        : { ...options, start: "faces" },
    );
    setScanning(true);
    // In manual mode, Space presses the Take picture button. Move focus there, so
    // Space doesn't press Start scan again.
    if (mode === "manual") requestAnimationFrame(() => captureButton.current?.focus());
  }, [vision, flip, mode, method, alwaysExtra]);

  const changeMethod = (next: ScanMethod) => {
    setMethodState(next);
    localStorage.setItem(METHOD_KEY, next);
    setScanning(false);
    setFrame(null);
    setFaces([]);
  };

  const changeMode = (next: CaptureMode) => {
    setModeState(next);
    localStorage.setItem(CAPTURE_MODE_KEY, next);
    void vision.setMode(next);
  };

  const takePicture = useCallback(async () => {
    const ok = await vision.requestCapture();
    setNotLined(!ok);
  }, [vision]);

  // Space takes the picture in manual mode (unless a control has focus: then Space
  // works that control, and the Take picture button handles itself).
  useEffect(() => {
    if (!scanning || mode !== "manual") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("button, input, select, textarea, a, [contenteditable='true']")) return;
      e.preventDefault();
      void takePicture();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scanning, mode, takePicture]);

  const onFrame = useCallback(
    async (v: HTMLVideoElement) => {
      const bitmap = await grabFrame(v);
      if (!bitmap) return;
      if (calibration.step === "moving") {
        await vision.calibrationFrame(Comlink.transfer(bitmap, [bitmap]));
        calibrationFrames.current++;
        if (calibrationFrames.current >= CALIBRATION_FRAMES) {
          const result = await vision.calibrationResult();
          if (result?.ok) {
            saveMirror(deviceId, result.mirrored);
            setFlip(result.mirrored ? "flipped" : "normal");
            setCalibration({
              step: "done",
              message: t(result.mirrored ? "scan.calibrate.flipped" : "scan.calibrate.normal"),
            });
          } else {
            setCalibration({ step: "done", message: t("scan.calibrate.again") });
          }
        }
        return;
      }
      if (!scanning) {
        bitmap.close();
        return;
      }
      const moved = Comlink.transfer(bitmap, [bitmap]);
      const report = await vision.cornerFrame(moved, performance.now());
      if (!report) return;
      setFrame(report);
      setMsAverage((m) => (m === null ? report.ms : m * 0.9 + report.ms * 0.1));
      const colors = report.colors;
      if (report.captured && colors) {
        let shot: { label: string; colors: Lab[] }[];
        if (colors.length === 27) {
          // A corner picture: its three faces.
          shot = [0, 1, 2].map((k) => ({
            label: t("scan.corner.face"),
            colors: colors.slice(k * 9, k * 9 + 9),
          }));
        } else {
          const label =
            method === "faces" || report.lowLight ? "scan.corner.face" : "scan.corner.extraFace";
          shot = [{ label: t(label), colors }];
        }
        setFaces((f) => [...f, ...shot]);
        setFlashes((n) => n + 1);
        setNotLined(false);
      }
      if (report.aligned) setNotLined(false);
      if (report.step === "done") {
        setScanning(false);
        setScanData(await vision.cornerScanData());
        const r = report.result;
        if (target && r?.ok) {
          const right = sameCube(r.state, nameScannedColors(r.faceColors), target.state);
          setTally((n) => ({ right: n.right + (right ? 1 : 0), total: n.total + 1 }));
        }
      }
    },
    [vision, scanning, calibration.step, deviceId, t, method, target],
  );

  useFramePump(
    cameraVideo,
    cameraStatus === "on" && (scanning || calibration.step === "moving"),
    onFrame,
  );

  // Calibration countdown, then 2.5 seconds of watching.
  useEffect(() => {
    if (calibration.step !== "countdown") return;
    const timer = setTimeout(() => {
      if (calibration.left > 1) setCalibration({ step: "countdown", left: calibration.left - 1 });
      else {
        calibrationFrames.current = 0;
        void vision.startCalibration().then(() => setCalibration({ step: "moving" }));
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [calibration, vision]);

  // Draw the guide (a corner's hexagon, or a face's square with its top bar).
  useEffect(() => {
    const canvas = overlay.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !frame) return;
    canvas.width = frame.width;
    canvas.height = frame.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const lit = frame.aligned || frame.state === "countdown" || frame.state === "capturing";
    // Center squares in the cube's usual colors, each with its color's letter.
    const mark = (c: StickerColor): CenterMark => ({
      color: DEFAULT_PROFILE.displayColors[c],
      letter: t(`scan.colorLetter.${c}`),
    });
    const ask = frame.askColor ? mark(frame.askColor) : null;
    const top = frame.askTopColor ? mark(frame.askTopColor) : null;
    const wanted = frame.wantColors?.map(mark) ?? null;
    drawCornerGuide(ctx, frame, ask, top, wanted, lit, mirrorPreview, tokens);
  }, [frame, tokens, mirrorPreview, t]);

  /**
   * New moves to check a scan with: from a solved cube, or (to check several scans in a
   * row without solving) from the cube as the last check left it.
   */
  const newTarget = async (fromHere = false) => {
    const { randomScrambleForEvent } = await import("cubing/scramble");
    const alg = (await randomScrambleForEvent("333")).toString();
    const start = fromHere && target ? target.state : solvedState();
    setTarget({ alg, state: applyMoves(start, parseAlg(alg)), chained: fromHere });
    if (!fromHere) setTally({ right: 0, total: 0 });
  };

  const result = frame?.result ?? null;
  // Two-corner scans say which stickers they doubt, and whether they're sure.
  const cornerResult = frame?.kind === "corners" && frame.result?.ok ? frame.result : null;
  const doubtful = cornerResult?.doubtful ?? [];
  // The real cube, in its real colors (the scan names stickers by where their centers were).
  const scannedCube = useMemo(
    () => (result?.ok ? realCube(result.state, nameScannedColors(result.faceColors)) : null),
    [result],
  );
  const verdict = useMemo(() => {
    if (!result?.ok || !target) return null;
    return sameCube(result.state, nameScannedColors(result.faceColors), target.state);
  }, [result, target]);

  let hintText: string = t("scan.hint.start");
  if (frame?.kind === "corners") {
    hintText = t(`scan.corner.hint.${frame.hint}`, {
      color: frame.askColor ? t(`scan.color.${frame.askColor}`) : "",
      top: frame.askTopColor ? t(`scan.color.${frame.askTopColor}`) : "",
    });
  }
  const lined =
    frame !== null && (frame.aligned || frame.state === "countdown" || frame.state === "capturing");
  const aspect =
    cameraVideo && cameraVideo.videoWidth > 0
      ? cameraVideo.videoWidth / cameraVideo.videoHeight
      : 16 / 9;

  return (
    <section aria-labelledby="scan-heading" className="flex flex-col gap-6 max-lg:gap-3">
      <h1 id="scan-heading" className="text-3xl font-bold max-lg:text-2xl">
        <GuideLink anchor="feature.scan-lab">{t("scan.heading")}</GuideLink>
      </h1>
      {/* On a phone the intro goes to the end; the privacy promise stays at the top. */}
      <p className="text-muted max-lg:order-last lg:-mt-4">{t("scan.intro")}</p>
      <p className="text-sm text-muted max-lg:-mt-2 lg:-mt-5">
        {t("scan.privacy")} <GuideLink anchor="privacy.camera">{t("nav.guide")}</GuideLink>
      </p>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 max-lg:gap-3 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* On a phone, while scanning, the camera and what to do stay at the top. */}
        <div
          className={`flex flex-col gap-3 self-start max-lg:gap-2 ${
            cameraStatus === "on" && !result ? STICKY_STAGE_LG : ""
          }`}
        >
          <div
            className="relative mx-auto w-full max-w-[min(100%,calc(75dvh*var(--aspect)))] overflow-hidden rounded-3xl border border-border bg-surface max-lg:max-w-[min(100%,calc(44dvh*var(--aspect)))]"
            style={{ "--aspect": aspect } as React.CSSProperties}
            data-testid="scan-view"
            data-step={frame?.step ?? "off"}
            data-state={frame?.state ?? "off"}
          >
            <div className={mirrorPreview ? "-scale-x-100" : undefined}>
              <video ref={attachVideo} playsInline muted className="block w-full" />
              {scanning && frame && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 opacity-20 ${
                    lined ? "bg-success" : "bg-danger"
                  }`}
                />
              )}
              <canvas
                ref={overlay}
                className="pointer-events-none absolute inset-0 h-full w-full"
              />
            </div>
            {scanning && frame && (
              <p
                className="absolute top-3 left-3 rounded-full border border-border bg-surface px-3 py-1 text-sm font-semibold text-text"
                data-testid="scan-lined"
              >
                <span aria-hidden="true" className={lined ? "text-success" : "text-danger"}>
                  {lined ? "✓ " : "✕ "}
                </span>
                {lined ? t("scan.lined.yes") : t("scan.lined.no")}
              </p>
            )}
            {frame !== null && frame.countdown !== null && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <span
                  key={frame.countdown}
                  className="rounded-full bg-bg/60 px-6 text-8xl font-bold text-text"
                >
                  {frame.countdown}
                </span>
              </div>
            )}
            {flashes > 0 && (
              <div
                key={flashes}
                aria-hidden="true"
                className="scan-flash pointer-events-none absolute inset-0"
              />
            )}
            {cameraStatus !== "on" && (
              <div className="flex min-h-64 items-center justify-center p-6 text-center max-lg:min-h-48">
                <CameraMessage status={cameraStatus} onStart={() => void startCamera()} />
              </div>
            )}
          </div>
          {frame?.kind === "corners" && frame.lowLight && frame.step !== "done" && (
            <p
              role="status"
              className="rounded-2xl border border-border bg-surface p-3 text-center"
              data-testid="scan-low-light"
            >
              <GuideLink anchor="scan.low-light">{t("scan.corner.lowLight")}</GuideLink>
            </p>
          )}
          <p
            aria-live="polite"
            className="text-center text-lg font-semibold max-lg:text-base"
            data-testid="scan-hint"
          >
            {calibration.step === "countdown"
              ? t("scan.calibrate.countdown", { count: calibration.left })
              : calibration.step === "moving"
                ? t("scan.calibrate.move")
                : notLined
                  ? t("scan.notLined")
                  : hintText}
          </p>
          {scanning && mode === "manual" && (
            <button
              ref={captureButton}
              type="button"
              className={`${primaryButton} mx-auto min-h-14 px-8 text-lg`}
              onClick={() => void takePicture()}
            >
              {t("scan.takePicture")}
            </button>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <CameraPicker
            choice={cameraChoice}
            cameras={cameras}
            onChoose={(choice) => {
              // A different camera may flip its picture differently: use what we know for it.
              setFlip(null);
              chooseCamera(choice);
            }}
          />
          <div className={`flex flex-wrap gap-2 max-lg:order-last ${STICKY_ACTIONS_LG}`}>
            <button
              type="button"
              className={`${primaryButton} max-lg:flex-1`}
              disabled={
                cameraStatus !== "on" ||
                calibration.step === "countdown" ||
                calibration.step === "moving"
              }
              onClick={() => void startScan()}
            >
              {faces.length > 0 || result ? t("scan.restart") : t("scan.start")}
            </button>
            {cameraStatus === "on" && (
              <button type="button" className={button} onClick={stopCamera}>
                {t("scan.cameraOff")}
              </button>
            )}
          </div>

          <div
            className="rounded-2xl border border-border bg-surface p-4"
            data-testid="scan-progress"
          >
            <h2 className="font-semibold">
              <GuideLink anchor="scan.grip">{t("scan.progress")}</GuideLink>
            </h2>
            <p className="text-sm text-muted">
              {t(
                `scan.corner.step.${
                  frame?.kind === "corners" ? frame.step : method === "faces" ? "faces" : "first"
                }`,
                { count: frame?.kind === "corners" ? frame.facesDone + 1 : 1 },
              )}
              {msAverage !== null && <> · {t("scan.speed", { ms: msAverage.toFixed(0) })}</>}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {faces.map((f, i) => (
                <FaceSwatch key={i} colors={f.colors} label={f.label} />
              ))}
            </div>
          </div>

          {result && (
            <div
              className="rounded-2xl border border-border bg-surface p-4"
              data-testid="scan-result"
              data-facelets={result.ok ? faceletString(result.state) : undefined}
              data-ok={result.ok}
            >
              <h2 className="font-semibold">{t("scan.result")}</h2>
              {result.ok ? (
                <>
                  <p className="text-sm text-muted">
                    {(cornerResult ? !cornerResult.unsure : result.runnerUp - result.cost > 10)
                      ? t("scan.sure")
                      : t("scan.notSure")}
                  </p>
                  <CubeNet state={result.state} colors={result.faceColors} doubtful={doubtful} />
                  {doubtful.length > 0 && (
                    <p className="text-sm text-muted">{t("scan.doubtful")}</p>
                  )}
                  {scannedCube ? (
                    <ScanToSolve state={scannedCube} />
                  ) : (
                    <p className="mt-3 text-sm text-muted">{t("scan.confirm.otherColors")}</p>
                  )}
                  {verdict !== null && (
                    <p
                      className={
                        verdict ? "font-semibold text-success" : "font-semibold text-danger"
                      }
                      data-testid="scan-verdict"
                    >
                      {verdict ? t("scan.check.match") : t("scan.check.noMatch")}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-danger">{t("scan.failed")}</p>
              )}
              {scanData && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-semibold">
                    <GuideLink anchor="scan.data">{t("scan.data.title")}</GuideLink>
                  </summary>
                  <p className="mt-1 text-sm text-muted">{t("scan.data.help")}</p>
                  <textarea
                    readOnly
                    value={scanData}
                    aria-label={t("scan.data.title")}
                    className="mt-2 h-24 w-full rounded-lg border border-border bg-bg p-2 font-mono text-xs"
                    onFocus={(e) => e.target.select()}
                  />
                  <button
                    type="button"
                    className={`${button} mt-2`}
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(scanData)
                        .then(() => setCopied(true))
                        .catch(() => setCopied(false));
                    }}
                  >
                    {copied ? t("scan.data.copied") : t("scan.data.copy")}
                  </button>
                </details>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-border bg-surface p-4">
            <h2 className="font-semibold">
              <GuideLink anchor="scan.check">{t("scan.check.title")}</GuideLink>
            </h2>
            <p className="text-sm text-muted">
              {target?.chained ? t("scan.check.chainedHelp") : t("scan.check.help")}
            </p>
            {target && (
              <p className="mt-2 font-mono" data-testid="scan-target">
                {target.alg}
              </p>
            )}
            {tally.total > 0 && (
              <p className="mt-2 text-sm" data-testid="scan-tally">
                {t("scan.check.tally", { right: tally.right, total: tally.total })}
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => void newTarget()}>
                {t("scan.check.new")}
              </button>
              {target && verdict !== null && (
                <button type="button" className={button} onClick={() => void newTarget(true)}>
                  {t("scan.check.more")}
                </button>
              )}
            </div>
          </div>

          <fieldset className="rounded-2xl border border-border bg-surface p-4">
            <legend className="px-1 font-semibold">
              <GuideLink anchor="settings.scan.method">{t("scan.method.legend")}</GuideLink>
            </legend>
            {(["corners", "faces"] as const).map((value) => (
              <div key={value} className="flex items-start gap-2 py-1">
                <input
                  type="radio"
                  id={`scan-method-${value}`}
                  name="scan-method"
                  checked={method === value}
                  onChange={() => changeMethod(value)}
                  className="mt-0.5 size-5 shrink-0 accent-accent"
                />
                <label htmlFor={`scan-method-${value}`}>{t(`scan.method.${value}`)}</label>
              </div>
            ))}
            {method === "corners" && (
              <div className="mt-2 flex items-start gap-2 border-t border-border pt-2">
                <input
                  type="checkbox"
                  id="scan-always-extra"
                  checked={alwaysExtra}
                  onChange={(e) => {
                    setAlwaysExtra(e.target.checked);
                    localStorage.setItem(ALWAYS_EXTRA_KEY, String(e.target.checked));
                  }}
                  className="mt-0.5 size-5 shrink-0 accent-accent"
                />
                <label htmlFor="scan-always-extra">
                  <GuideLink anchor="settings.scan.always-extra">{t("scan.alwaysExtra")}</GuideLink>
                </label>
              </div>
            )}
          </fieldset>

          <fieldset className="rounded-2xl border border-border bg-surface p-4">
            <legend className="px-1 font-semibold">
              <GuideLink anchor="settings.scan.capture-mode">{t("scan.mode.legend")}</GuideLink>
            </legend>
            {(["auto", "manual"] as const).map((value) => (
              <div key={value} className="flex items-start gap-2 py-1">
                <input
                  type="radio"
                  id={`scan-mode-${value}`}
                  name="scan-mode"
                  checked={mode === value}
                  onChange={() => changeMode(value)}
                  className="mt-0.5 size-5 shrink-0 accent-accent"
                />
                <label htmlFor={`scan-mode-${value}`}>{t(`scan.mode.${value}`)}</label>
              </div>
            ))}
          </fieldset>

          <fieldset className="rounded-2xl border border-border bg-surface p-4">
            <legend className="px-1 font-semibold">
              <GuideLink anchor="settings.scan.flip">{t("scan.flip.legend")}</GuideLink>
            </legend>
            {(["auto", "normal", "flipped"] as const).map((value) => (
              <div key={value} className="flex items-center gap-2 py-1">
                <input
                  type="radio"
                  id={`scan-flip-${value}`}
                  name="scan-flip"
                  checked={flip === value}
                  onChange={() => setFlip(value)}
                  className="size-5 accent-accent"
                />
                <label htmlFor={`scan-flip-${value}`}>{t(`scan.flip.${value}`)}</label>
              </div>
            ))}
            <button
              type="button"
              className={`${button} mt-2`}
              disabled={cameraStatus !== "on" || scanning}
              onClick={() => setCalibration({ step: "countdown", left: CALIBRATION_SECONDS })}
            >
              {t("scan.calibrate.button")}
            </button>
            {calibration.step === "done" && <p className="mt-2 text-sm">{calibration.message}</p>}
            <div className="mt-3 flex items-center gap-2">
              <input
                type="checkbox"
                id="scan-mirror-preview"
                checked={mirrorPreview}
                onChange={(e) => setMirrorPreview(e.target.checked)}
                className="size-5 accent-accent"
              />
              <label htmlFor="scan-mirror-preview">
                <GuideLink anchor="settings.scan.mirror-preview">
                  {t("scan.mirrorPreview")}
                </GuideLink>
              </label>
            </div>
          </fieldset>
        </div>
      </div>
    </section>
  );
}
