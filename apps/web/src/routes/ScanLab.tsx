/**
 * Scan Lab: an early, rough test of reading a real cube with the camera
 * (M2 vision spike). The polished scan screen comes in M4.
 */
import {
  applyMoves,
  DEFAULT_PROFILE,
  FACES,
  facelets,
  faceletString,
  parseAlg,
  solvedState,
  type CubeState,
  type Face,
  type StickerColor,
} from "@solvepath/cube-core";
import {
  faceMaps,
  hexToOklab,
  nameScannedColors,
  realCube,
  oklabToHex,
  sameCube,
  type CaptureMode,
  type Lab,
  type Point,
} from "@solvepath/vision";
import * as Comlink from "comlink";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { STICKY_ACTIONS_LG, STICKY_STAGE_LG } from "../components/phoneLayout";
import { GuideLink } from "../guide/GuideLink";
import { ScanToSolve } from "../solver/ScanToSolve";
import { contrastRatio } from "../theme/contrast";
import { useThemeTokens } from "../theme/useThemeTokens";
import {
  grabFrame,
  saveMirror,
  savedMirror,
  useCamera,
  useFramePump,
  type CameraChoice,
  type CameraStatus,
} from "../vision/camera";
import type { CornerWorkerFrame, VisionApi } from "../vision/worker";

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

function useVisionWorker() {
  const api = useMemo(() => {
    const worker = new Worker(new URL("../vision/worker.ts", import.meta.url), { type: "module" });
    return { worker, remote: Comlink.wrap<VisionApi>(worker) };
  }, []);
  useEffect(() => () => api.worker.terminate(), [api]);
  return api.remote;
}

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
  const [target, setTarget] = useState<{ alg: string; state: CubeState } | null>(null);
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
      }
    },
    [vision, scanning, calibration.step, deviceId, t, method],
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

  const newTarget = async () => {
    const { randomScrambleForEvent } = await import("cubing/scramble");
    const alg = (await randomScrambleForEvent("333")).toString();
    setTarget({ alg, state: applyMoves(solvedState(), parseAlg(alg)) });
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
          <label className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4">
            <span className="font-semibold">
              <GuideLink anchor="settings.scan.camera">{t("scan.cameraChoice.label")}</GuideLink>
            </span>
            <select
              value={cameraChoice}
              onChange={(e) => {
                // A different camera may flip its picture differently: use what we know for it.
                setFlip(null);
                chooseCamera(e.target.value as CameraChoice);
              }}
              className="min-h-11 rounded-xl border border-border bg-raised px-2"
              data-testid="scan-camera"
            >
              <option value="front">{t("scan.cameraChoice.front")}</option>
              <option value="back">{t("scan.cameraChoice.back")}</option>
              {cameras.length > 2 &&
                cameras.map((c, i) => (
                  <option key={c.deviceId} value={`device:${c.deviceId}`}>
                    {c.label || t("scan.cameraChoice.numbered", { number: i + 1 })}
                  </option>
                ))}
              {cameraChoice.startsWith("device:") &&
                !cameras.some((c) => `device:${c.deviceId}` === cameraChoice) && (
                  <option value={cameraChoice}>{t("scan.cameraChoice.picked")}</option>
                )}
            </select>
          </label>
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
            <p className="text-sm text-muted">{t("scan.check.help")}</p>
            {target && (
              <p className="mt-2 font-mono" data-testid="scan-target">
                {target.alg}
              </p>
            )}
            <button type="button" className={`${button} mt-2`} onClick={() => void newTarget()}>
              {t("scan.check.new")}
            </button>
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

function CameraMessage({ status, onStart }: { status: CameraStatus; onStart: () => void }) {
  const { t } = useTranslation();
  if (status === "starting") return <p>{t("scan.camera.starting")}</p>;
  const problem = status === "denied" || status === "missing" || status === "error" ? status : null;
  return (
    <div className="flex flex-col items-center gap-3">
      {problem && <p className="text-danger">{t(`scan.camera.${problem}`)}</p>}
      <button type="button" className={primaryButton} onClick={onStart}>
        {t("scan.camera.start")}
      </button>
    </div>
  );
}

/** A captured face: 9 squares in the colors we read, as the camera saw them. */
function FaceSwatch({ colors, label }: { colors: Lab[]; label: string }) {
  return (
    <figure className="flex flex-col items-center gap-1">
      <div
        className="grid grid-cols-3 gap-0.5 rounded-md bg-bg p-0.5"
        role="img"
        aria-label={label}
      >
        {colors.map((c, i) => (
          <span key={i} className="size-4 rounded-sm" style={{ backgroundColor: oklabToHex(c) }} />
        ))}
      </div>
      <figcaption className="text-xs text-muted">{label}</figcaption>
    </figure>
  );
}

/** The whole cube laid flat: U on top, then L F R B, then D. */
function CubeNet({
  state,
  colors,
  doubtful = [],
}: {
  state: CubeState;
  colors: Record<Face, Lab>;
  /** Sticker positions we're not sure about: drawn with an outline. */
  doubtful?: readonly number[];
}) {
  const { t } = useTranslation();
  const labels = facelets(state);
  const spots: Record<Face, [number, number]> = {
    U: [1, 0],
    L: [0, 1],
    F: [1, 1],
    R: [2, 1],
    B: [3, 1],
    D: [1, 2],
  };
  return (
    <div className="my-2 grid w-fit grid-cols-4 gap-1" role="img" aria-label={t("scan.netLabel")}>
      {FACES.map((face) => (
        <div
          key={face}
          className="grid grid-cols-3 gap-0.5"
          style={{ gridColumn: spots[face][0] + 1, gridRow: spots[face][1] + 1 }}
        >
          {labels.slice(FACES.indexOf(face) * 9, FACES.indexOf(face) * 9 + 9).map((l, i) => (
            <span
              key={i}
              className={`size-4 rounded-sm ${
                doubtful.includes(FACES.indexOf(face) * 9 + i)
                  ? "outline-2 outline-offset-1 outline-text outline-dashed"
                  : ""
              }`}
              data-doubtful={doubtful.includes(FACES.indexOf(face) * 9 + i) || undefined}
              style={{ backgroundColor: oklabToHex(colors[l]) }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

type Tokens = ReturnType<typeof useThemeTokens>;

/** A line that shows on any background: dark underneath, light (or green) on top. */
function strokeTwice(ctx: CanvasRenderingContext2D, top: string) {
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = top;
  ctx.stroke();
}

/** A center square to show: its color (as #rrggbb) and letter. */
interface CenterMark {
  color: string;
  letter: string;
}

/**
 * The letter color that stands out most on a square's color: black or white,
 * whichever has the higher contrast. (The most contrast any color can have
 * against another is always with black or white, never with a hue across the
 * color wheel: opposite hues can be equally bright and blur together.)
 */
function letterColor(background: string): string {
  return contrastRatio(background, "#000000") >= contrastRatio(background, "#ffffff")
    ? "#000000"
    : "#ffffff";
}

/**
 * Fills a center square (given by its 4 corners, any perspective) with a
 * color, and writes a bold letter in the middle (black or white, whichever stands out more). `size` is the letter
 * height, the same for every square. Readable in a mirrored preview too.
 */
function centerMark(
  ctx: CanvasRenderingContext2D,
  corners: readonly Point[],
  middle: Point,
  size: number,
  mark: CenterMark,
  mirrored: boolean,
) {
  ctx.beginPath();
  corners.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = mark.color;
  ctx.fill();
  ctx.save();
  ctx.translate(middle.x, middle.y);
  if (mirrored) ctx.scale(-1, 1);
  ctx.fillStyle = letterColor(mark.color);
  ctx.font = `bold ${Math.round(size)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(mark.letter, 0, size * 0.06);
  ctx.restore();
}

/** The 3x3 grid of each face of a corner view, through its corner points. */
function cornerGrid(ctx: CanvasRenderingContext2D, points: readonly Point[]) {
  ctx.beginPath();
  for (const map of faceMaps(points)) {
    for (let k = 0; k <= 3; k++) {
      for (const [a, b] of [
        [map(k / 3, 0), map(k / 3, 1)],
        [map(0, k / 3), map(1, k / 3)],
      ] as const) {
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
    }
  }
}

/**
 * Draws the guide for a two-corner scan: the hexagon with each face's grid
 * for a corner picture, or a square with the center's color letter for an
 * extra face picture.
 */
function drawCornerGuide(
  ctx: CanvasRenderingContext2D,
  frame: CornerWorkerFrame,
  ask: CenterMark | null,
  topMark: CenterMark | null,
  wanted: CenterMark[] | null,
  lit: boolean,
  mirrored: boolean,
  tokens: Tokens,
) {
  const top = lit ? tokens.success : "rgba(255,255,255,0.95)";
  if (frame.step === "extra" || frame.step === "faces") {
    const tg = frame.extraTarget;
    const cell = tg.width / 3;
    // Low light: a bar above the square, in the color of the side that goes on top.
    if (topMark) {
      const height = cell * 0.36;
      const y = tg.y - height - cell * 0.05;
      const bar = [
        { x: tg.x, y },
        { x: tg.x + tg.width, y },
        { x: tg.x + tg.width, y: y + height },
        { x: tg.x, y: y + height },
      ];
      const middle = { x: tg.x + tg.width / 2, y: y + height / 2 };
      centerMark(ctx, bar, middle, height * 0.8, topMark, mirrored);
    }
    // The center square shows which side: its color, with a bold black letter.
    if (ask) {
      const x = tg.x + cell;
      const y = tg.y + cell;
      const square = [
        { x, y },
        { x: x + cell, y },
        { x: x + cell, y: y + cell },
        { x, y: y + cell },
      ];
      centerMark(ctx, square, { x: x + cell / 2, y: y + cell / 2 }, cell * 0.55, ask, mirrored);
    }
    ctx.beginPath();
    for (let k = 0; k <= 3; k++) {
      ctx.moveTo(tg.x + (k * tg.width) / 3, tg.y);
      ctx.lineTo(tg.x + (k * tg.width) / 3, tg.y + tg.height);
      ctx.moveTo(tg.x, tg.y + (k * tg.height) / 3);
      ctx.lineTo(tg.x + tg.width, tg.y + (k * tg.height) / 3);
    }
    strokeTwice(ctx, top);
    return;
  }
  if (frame.step === "done") return;
  // Second picture: each face's center square shows the color that goes there.
  // Filled first, so the grid lines sit on top. One letter size for all three.
  if (wanted) {
    const g = frame.guide;
    const size = (Math.hypot(g[2]!.x - g[0]!.x, g[2]!.y - g[0]!.y) / 3) * 0.5;
    faceMaps(g).forEach((map, i) => {
      const mark = wanted[i];
      if (!mark) return;
      const square = [map(1 / 3, 1 / 3), map(2 / 3, 1 / 3), map(2 / 3, 2 / 3), map(1 / 3, 2 / 3)];
      centerMark(ctx, square, map(0.5, 0.5), size, mark, mirrored);
    });
  }
  cornerGrid(ctx, frame.guide);
  strokeTwice(ctx, top);
  // Where we see the cube, if it isn't lined up yet: a thin dashed hexagon.
  if (frame.corner && !lit) {
    ctx.beginPath();
    frame.corner
      .slice(1)
      .forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = tokens.warning;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
