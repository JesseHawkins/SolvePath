/**
 * The Scan page (M4): show your cube to the camera in two corner pictures, check
 * what we read (tap any square to fix it), and go solve it.
 *
 * First time: a short lesson on holding the cube. Then the camera, a coaching line
 * (what to do next, and tips about the light), and a ring that fills in with each
 * side's color. The scan starts from the colors of the cube in use and works out
 * which of your cubes it is; a new cube is saved under a name from a list.
 *
 * Scan Lab (/scan-lab) keeps the testing tools: other ways to scan, calibrating,
 * accuracy checks.
 */
import { colorWord, facelets, FACES, type Face, type StickerColor } from "@solvepath/cube-core";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { STICKY_ACTIONS_LG, STICKY_STAGE_LG } from "../components/phoneLayout";
import { GuideLink } from "../guide/GuideLink";
import { GripLesson, LESSON_SEEN_KEY } from "../scan/GripLesson";
import { asNew } from "../scan/decide";
import { poppedFixText } from "../scan/poppedFix";
import { ProfilesPanel } from "../scan/ProfilesPanel";
import { ProgressRing } from "../scan/ProgressRing";
import { StickerNet } from "../scan/StickerNet";
import { useRescanInbox } from "../solver/rescanInbox";
import { ScanToSolve } from "../solver/ScanToSolve";
import { useThemeTokens } from "../theme/useThemeTokens";
import { useCamera } from "../vision/camera";
import { CameraMessage, CameraPicker } from "../vision/CameraControls";
import { drawCornerGuide, type CenterMark } from "../vision/drawGuide";
import { MarkingCard } from "../scan/MarkingCard";
import { ProfileNote } from "../scan/ProfileNote";
import { useScan } from "../scan/useScan";

const button = "sp-btn";
const primaryButton = "sp-btn-primary";

export function Scan() {
  const { t } = useTranslation();
  const {
    attachVideo,
    video,
    status: cameraStatus,
    deviceId,
    facing,
    choice,
    cameras,
    choose: chooseCamera,
    start: startCamera,
  } = useCamera();
  const tokens = useThemeTokens();
  const [params] = useSearchParams();
  const returnTo = useRescanInbox((s) => s.returnTo);
  const asked = useRescanInbox((s) => s.expected !== null);
  /** A rescan for the Solve page: the cube goes back there to be checked. */
  const rescan = params.get("for") === "rescan" && asked;
  const typeLink = rescan ? "/scan/type?for=rescan" : "/scan/type";
  const [lesson, setLesson] = useState(
    () => !rescan && localStorage.getItem(LESSON_SEEN_KEY) !== "true",
  );
  const scan = useScan({ video, status: cameraStatus, deviceId }, lesson);
  const { active, frame, sides, flashes, failed, startScan, decision, draftName } = scan;
  const { answer, profile, slots, hexes, netColors, picking, setPicking, offerMarking } = scan;
  const overlay = useRef<HTMLCanvasElement>(null);

  // A front camera's picture is shown like a mirror (as people expect); a back camera's isn't.
  const backCamera = facing ? facing === "environment" : choice === "back";
  const mirrorPreview = !backCamera;

  // Draw the guide over the camera picture.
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
      letter: t(`colors.${colorWord(active, c)}`)
        .charAt(0)
        .toUpperCase(),
    });
    const ask = frame.askColor ? mark(frame.askColor) : null;
    const top = frame.askTopColor ? mark(frame.askTopColor) : null;
    const wanted = frame.wantColors?.map(mark) ?? null;
    drawCornerGuide(ctx, frame, ask, top, wanted, lit, mirrorPreview, tokens);
  }, [frame, tokens, mirrorPreview, t, active]);

  const word = (c: StickerColor | null) => (c ? t(`colors.${colorWord(active, c)}`) : "");
  const hint = frame
    ? t(`scan.corner.hint.${frame.hint}`, {
        color: word(frame.askColor),
        top: word(frame.askTopColor),
      })
    : t("scanPage.intro");
  const lined =
    frame !== null && (frame.aligned || frame.state === "countdown" || frame.state === "capturing");

  const faceText = (f: Face) =>
    slots && profile ? t(`colors.${colorWord(profile, slots[f])}`) : "";
  const poppedWords = answer?.popped ? poppedFixText(answer.popped, faceText) : null;
  const squareWords = (pos: number) => {
    if (!answer) return "";
    return t("scanPage.review.square", {
      number: (pos % 9) + 1,
      color: faceText(FACES[Math.floor(pos / 9)]!),
      now: faceText(facelets(answer.state)[pos]!),
    });
  };

  const aspect = video && video.videoWidth > 0 ? video.videoWidth / video.videoHeight : 16 / 9;
  const showCamera = !lesson && !decision && !failed;

  return (
    <section aria-labelledby="scan-heading" className="flex flex-col gap-6 max-lg:gap-3">
      <h1 id="scan-heading" className="sp-title">
        <GuideLink anchor="feature.scan">{t("scanPage.heading")}</GuideLink>
      </h1>
      <p className="text-sm text-muted max-lg:-mt-2 lg:-mt-5">
        {t("scan.privacy")} <GuideLink anchor="privacy.camera">{t("nav.guide")}</GuideLink>
      </p>

      {rescan && (
        <p
          className="flex flex-wrap items-center gap-3 sp-card border-accent p-3"
          data-testid="scan-rescan"
        >
          {t("solve.rescan.checking")}
          <Link to={returnTo} className="underline underline-offset-4">
            {t("solve.rescan.back")}
          </Link>
        </p>
      )}

      {lesson && (
        <GripLesson
          onDone={() => {
            localStorage.setItem(LESSON_SEEN_KEY, "true");
            setLesson(false);
          }}
        />
      )}

      {showCamera && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 max-lg:gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div
            className={`flex flex-col gap-3 self-start max-lg:gap-2 ${
              cameraStatus === "on" ? STICKY_STAGE_LG : ""
            }`}
          >
            <div
              className="relative mx-auto w-full max-w-[min(100%,calc(75dvh*var(--aspect)))] overflow-hidden sp-card max-lg:max-w-[min(100%,calc(44dvh*var(--aspect)))]"
              style={{ "--aspect": aspect } as React.CSSProperties}
              data-testid="scan-view"
              data-step={frame?.step ?? "off"}
            >
              <div className={mirrorPreview ? "-scale-x-100" : undefined}>
                <video ref={attachVideo} playsInline muted className="block w-full" />
                <canvas
                  ref={overlay}
                  className="pointer-events-none absolute inset-0 h-full w-full"
                />
              </div>
              {frame !== null && frame.countdown !== null && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <span className="rounded-full bg-bg/60 px-6 text-8xl font-bold text-text">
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
            <div className="flex items-center gap-3">
              <ProgressRing
                colors={sides}
                label={t("scanPage.progress", { count: sides.length })}
              />
              <div className="flex flex-col gap-1">
                <p
                  aria-live="polite"
                  className={`text-lg font-semibold max-lg:text-base ${lined ? "text-success" : ""}`}
                  data-testid="scan-hint"
                >
                  {hint}
                </p>
                {frame?.light && (
                  <p role="status" className="text-sm" data-testid="scan-light">
                    <GuideLink anchor="scan.light">{t(`scanPage.light.${frame.light}`)}</GuideLink>
                  </p>
                )}
                {active.marked && (
                  <p className="text-sm" data-testid="scan-marking">
                    <GuideLink anchor="scan.marking">
                      {t("scanPage.marking.on", {
                        color: t(`colors.${colorWord(active, active.marked)}`),
                      })}
                    </GuideLink>
                  </p>
                )}
                {frame?.lowLight && frame.step !== "done" && (
                  <p role="status" className="text-sm" data-testid="scan-low-light">
                    <GuideLink anchor="scan.low-light">{t("scan.corner.lowLight")}</GuideLink>
                  </p>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <details className="sp-card p-3">
              <summary className="cursor-pointer font-semibold">{t("scanPage.settings")}</summary>
              <div className="mt-2 flex flex-col gap-2">
                <CameraPicker choice={choice} cameras={cameras} onChoose={chooseCamera} />
                <Link to="/scan-lab" className="text-sm underline">
                  {t("nav.scanLab")}
                </Link>
              </div>
            </details>
            <ProfilesPanel />
            <div className={`flex flex-wrap gap-2 max-lg:order-last ${STICKY_ACTIONS_LG}`}>
              <button
                type="button"
                className={`${button} max-lg:flex-1`}
                onClick={() => {
                  startScan();
                  setLesson(true);
                }}
              >
                {t("scanPage.lesson.replay")}
              </button>
              <Link to={typeLink} className={`${button} flex items-center max-lg:flex-1`}>
                {t("scanPage.typeIt")}
              </Link>
            </div>
          </div>
        </div>
      )}

      {failed && (
        <div className="flex flex-col gap-3 sp-card p-4">
          <p role="alert">{t("scan.corner.hint.rescan")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primaryButton} onClick={startScan}>
              {t("scanPage.again")}
            </button>
            <Link to={typeLink} className={`${button} flex items-center`}>
              {t("scanPage.typeIt")}
            </Link>
          </div>
        </div>
      )}

      {decision?.kind === "ask" && (
        <div className="flex flex-col gap-3 sp-card p-4" data-testid="scan-mirror">
          <h2 className="text-xl font-bold">{t("scanPage.mirror.question")}</h2>
          <p className="text-sm text-muted">{t("scanPage.mirror.help")}</p>
          <div className="flex flex-wrap gap-3">
            {decision.choices.map((c, i) => {
              const p = asNew(c, draftName).profile;
              const slot = p.scheme.F;
              return (
                <button
                  key={i}
                  type="button"
                  className={`${button} flex items-center gap-2`}
                  onClick={() => scan.pickMirror(c)}
                >
                  <span
                    aria-hidden="true"
                    className="size-6 rounded-md border border-border"
                    style={{ backgroundColor: p.displayColors[slot] }}
                  />
                  {t(`colors.${colorWord(p, slot)}`)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {answer && profile && (
        <div
          className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[auto_minmax(0,1fr)]"
          data-testid="scan-review"
        >
          <div className="flex flex-col gap-3 sp-card p-4">
            <h2 className="text-xl font-bold">
              <GuideLink anchor="scan.review">{t("scanPage.review.title")}</GuideLink>
            </h2>
            <p className="text-sm">
              {answer.doubtful.length > 0
                ? t("scanPage.review.doubtful", { count: answer.doubtful.length })
                : t("scanPage.review.tap")}
            </p>
            <StickerNet
              colors={netColors}
              label={t("scanPage.review.netLabel")}
              squareLabel={squareWords}
              onTap={setPicking}
              doubtful={answer.doubtful}
              pointed={answer.popped?.positions ?? []}
              selected={picking}
              testId="scan-net"
            />
            {picking !== null && hexes && (
              <div className="flex flex-col gap-2" data-testid="scan-pick">
                <p className="text-sm font-semibold">{t("scanPage.review.pick")}</p>
                <div className="flex flex-wrap gap-2">
                  {FACES.map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={`${button} flex items-center gap-2 px-3`}
                      onClick={() => scan.fix(picking, f)}
                    >
                      <span
                        aria-hidden="true"
                        className="size-5 rounded-sm border border-border"
                        style={{ backgroundColor: hexes[f] }}
                      />
                      {faceText(f)}
                    </button>
                  ))}
                  <button type="button" className={button} onClick={() => setPicking(null)}>
                    {t("scanPage.review.cancel")}
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-3">
            {offerMarking && (
              <MarkingCard
                profile={profile}
                pair={offerMarking.pair}
                onDone={scan.startMarking}
                onLater={scan.notNow}
              />
            )}
            {answer.popped ? (
              <div
                role="alert"
                className="flex flex-col gap-2 sp-card border-danger p-4"
                data-testid="scan-popped"
              >
                <p>{t(`scanPage.popped.${answer.popped.kind}`)}</p>
                <p className="text-sm">{t("scanPage.popped.anyOne")}</p>
                <p className="font-semibold" data-testid="scan-popped-fix">
                  {poppedWords?.key === "scanPage.popped.twist" &&
                    t(poppedWords.key, poppedWords.values)}
                  {poppedWords?.key === "scanPage.popped.flip" &&
                    t(poppedWords.key, poppedWords.values)}
                  {poppedWords?.key === "scanPage.popped.swap" &&
                    t(poppedWords.key, poppedWords.values)}
                </p>
                <p className="text-sm">{t("scanPage.popped.thenScan")}</p>
                <p className="text-sm">{t("scanPage.popped.misread")}</p>
                <GuideLink anchor="help.popped-cube">{t("scanPage.popped.fix")}</GuideLink>
              </div>
            ) : (
              <>
                <ProfileNote profile={profile} draftName={draftName} onName={scan.setDraftName} />
                {decision && decision.kind !== "ask" && (
                  <ScanToSolve
                    state={decision.cube}
                    onSolve={scan.keepProfile}
                    {...(rescan
                      ? {
                          rescan: {
                            source: "camera" as const,
                            sure: !decision.answer.unsure && decision.answer.doubtful.length === 0,
                          },
                        }
                      : {})}
                  />
                )}
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} onClick={startScan}>
                {t("scanPage.again")}
              </button>
              <Link to={typeLink} className={`${button} flex items-center`}>
                {t("scanPage.typeIt")}
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
