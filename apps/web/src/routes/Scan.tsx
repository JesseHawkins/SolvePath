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
import {
  colorWord,
  facelets,
  FACES,
  STICKER_COLORS,
  type CubeProfile,
  type Face,
  type StickerColor,
} from "@solvepath/cube-core";
import {
  blendScan,
  colorDistance,
  dotFor,
  knownColorsOf,
  mixedUpPair,
  profileFromScan,
  nameWithProfile,
  profileLooks,
  refit,
  type Lab,
  type Pins,
  type ScanAnswer,
} from "@solvepath/vision";
import * as Comlink from "comlink";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { STICKY_ACTIONS_LG, STICKY_STAGE_LG } from "../components/phoneLayout";
import { GuideLink } from "../guide/GuideLink";
import { GripLesson, LESSON_SEEN_KEY } from "../scan/GripLesson";
import { asNew, decide, DRAFT_ID, redecide, type ScanDecision } from "../scan/decide";
import { loadMixedUp, sameMixUp, saveMixedUp, type MixedUp } from "../scan/mixedUp";
import { profileLabel } from "../scan/profileLabel";
import { poppedFixText } from "../scan/poppedFix";
import { ProfilesPanel } from "../scan/ProfilesPanel";
import { ProgressRing } from "../scan/ProgressRing";
import { StickerNet } from "../scan/StickerNet";
import {
  allProfiles,
  freeName,
  newProfileId,
  PROFILE_NAMES,
  useActiveProfile,
  useProfiles,
  type ProfileName,
} from "../settings/profiles";
import { useRescanInbox } from "../solver/rescanInbox";
import { ScanToSolve } from "../solver/ScanToSolve";
import { useThemeTokens } from "../theme/useThemeTokens";
import { grabFrame, saveMirror, savedMirror, useCamera, useFramePump } from "../vision/camera";
import { CameraMessage, CameraPicker } from "../vision/CameraControls";
import { drawCornerGuide, type CenterMark } from "../vision/drawGuide";
import { useVisionWorker } from "../vision/useVisionWorker";
import type { CornerWorkerFrame } from "../vision/worker";

const button =
  "min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border disabled:opacity-60";
const primaryButton =
  "min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent disabled:opacity-60";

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
  const vision = useVisionWorker();
  const tokens = useThemeTokens();
  const active = useActiveProfile();
  const profiles = useProfiles((s) => s.profiles);
  const saveProfile = useProfiles((s) => s.save);
  const setActive = useProfiles((s) => s.setActive);

  const [params] = useSearchParams();
  const returnTo = useRescanInbox((s) => s.returnTo);
  const asked = useRescanInbox((s) => s.expected !== null);
  /** A rescan for the Solve page: the cube goes back there to be checked. */
  const rescan = params.get("for") === "rescan" && asked;
  const typeLink = rescan ? "/scan/type?for=rescan" : "/scan/type";
  const [lesson, setLesson] = useState(
    () => !rescan && localStorage.getItem(LESSON_SEEN_KEY) !== "true",
  );
  const [frame, setFrame] = useState<CornerWorkerFrame | null>(null);
  /** Each side's center color as read so far (for the ring), in the order read. */
  const [sides, setSides] = useState<string[]>([]);
  const [flashes, setFlashes] = useState(0);
  /** What the scan read, before any fixes (tap-to-fix always starts from it). */
  const [scanned, setScanned] = useState<ScanAnswer | null>(null);
  const [pins, setPins] = useState<Pins>({});
  const [decision, setDecision] = useState<ScanDecision | null>(null);
  const [failed, setFailed] = useState(false);
  const [picking, setPicking] = useState<number | null>(null);
  const [draftName, setDraftName] = useState<ProfileName>("speed");
  /** Tap-to-fix changes so far (each square's old color and the one picked). */
  const [fixes, setFixes] = useState<{ from: Face; to: Face }[]>([]);
  /** The colors the scan before this one mixed up (marking mode's trigger). */
  const [previous, setPrevious] = useState<MixedUp | null>(null);
  const [markingLater, setMarkingLater] = useState(false);
  /** Whether the camera's flip was unknown for this scan (then a good scan settles it). */
  const flipUnknown = useRef(false);
  const overlay = useRef<HTMLCanvasElement>(null);

  // A front camera's picture is shown like a mirror (as people expect); a back camera's isn't.
  const backCamera = facing ? facing === "environment" : choice === "back";
  const mirrorPreview = !backCamera;

  const reset = () => {
    setFrame(null);
    setSides([]);
    setScanned(null);
    setPins({});
    setDecision(null);
    setFailed(false);
    setPicking(null);
    setFixes([]);
    setMarkingLater(false);
  };

  /** Starts a scan (with everything from the last one already cleared). */
  const beginScan = useCallback(async () => {
    const saved = savedMirror(deviceId);
    flipUnknown.current = saved === null;
    await vision.startCornerScan({
      mirrored: saved ?? "unknown",
      knownColors: knownColorsOf(active),
      profile: active,
      mode: "auto",
      markedColor: active.marked ? profileLooks(active)[active.marked] : null,
    });
  }, [vision, deviceId, active]);
  /** Set once this scan's session has been started in the worker. */
  const started = useRef(false);

  const startScan = () => {
    reset();
    started.current = false;
  };

  /** A finished scan: work out which cube it is (and whether to ask anything). */
  const finish = useCallback(
    (answer: ScanAnswer) => {
      setScanned(answer);
      setPrevious(loadMixedUp());
      const name = freeName(profiles, "speed") as ProfileName;
      setDraftName(PROFILE_NAMES.find((n) => n === name) ?? "speed");
      const d = decide(answer, allProfiles(), name);
      setDecision(d);
      if (d.kind !== "ask") {
        setScanned(d.answer);
        if (flipUnknown.current) saveMirror(deviceId, d.answer.mirrored);
      }
    },
    [profiles, deviceId],
  );

  const onFrame = useCallback(
    async (v: HTMLVideoElement) => {
      const bitmap = await grabFrame(v);
      if (!bitmap) return;
      // The scan starts with the first picture from the camera (no button to find).
      if (!started.current) {
        started.current = true;
        await beginScan();
      }
      const report = await vision.cornerFrame(
        Comlink.transfer(bitmap, [bitmap]),
        performance.now(),
      );
      if (!report) return;
      setFrame(report);
      const colors = report.colors;
      if (report.captured && colors) {
        const hex = (k: number) => active.displayColors[nearestSlot(colors[k * 9 + 4]!, active)];
        if (colors.length === 27) setSides((s) => [...s, hex(0), hex(1), hex(2)].slice(0, 6));
        else if (report.step === "faces" || report.lowLight) {
          setSides((s) => [...s, hex(0)].slice(0, 6));
        }
        setFlashes((n) => n + 1);
      }
      if (report.step === "done") {
        if (report.result?.ok) finish(report.result);
        else setFailed(true);
      }
    },
    [vision, active, finish, beginScan],
  );

  const scanning = cameraStatus === "on" && !lesson && !decision && !failed;
  useFramePump(video, scanning, onFrame);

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

  const answer = decision && decision.kind !== "ask" ? decision.answer : null;
  const profile = decision && decision.kind !== "ask" ? decision.profile : null;
  // Which of the profile's colors each face of the scan (as held) is.
  const slots = useMemo(
    () => (answer && profile ? nameWithProfile(answer.faceColors, profile).names : null),
    [answer, profile],
  );
  const hexes = useMemo(
    () =>
      slots && profile
        ? (Object.fromEntries(FACES.map((f) => [f, profile.displayColors[slots[f]]])) as Record<
            Face,
            string
          >)
        : null,
    [slots, profile],
  );
  const faceText = (f: Face) =>
    slots && profile ? t(`colors.${colorWord(profile, slots[f])}`) : "";
  const poppedWords = answer?.popped ? poppedFixText(answer.popped, faceText) : null;
  const netColors = useMemo(
    () => (answer && hexes ? facelets(answer.state).map((f) => hexes[f]) : []),
    [answer, hexes],
  );

  /** Tap-to-fix: the user says which color a square really is. */
  const fix = (position: number, face: Face) => {
    if (!scanned || !profile) return;
    const next = { ...pins, [position]: face };
    setPins(next);
    const before = answer ? facelets(answer.state)[position] : undefined;
    if (before && before !== face) setFixes((f) => [...f, { from: before, to: face }]);
    setPicking(null);
    const d = redecide(refit(scanned, next), profile);
    if (d) setDecision(d);
  };

  /** The mirror question: the user picked which color was by their right hand. */
  const pickMirror = (chosen: ScanAnswer) => {
    const d = asNew(chosen, draftName);
    setScanned(d.answer);
    setDecision(d);
    if (flipUnknown.current) saveMirror(deviceId, chosen.mirrored);
  };

  // Marking mode: the two colors this scan mixed up (as the cube's own color names).
  const mixedNow = useMemo<MixedUp | null>(() => {
    if (!answer || !profile || !slots || profile.id === DRAFT_ID) return null;
    const pair = mixedUpPair(answer, fixes);
    return pair ? { profile: profile.id, pair: [slots[pair[0]], slots[pair[1]]] } : null;
  }, [answer, profile, slots, fixes]);
  // Remembered for the next scan (on this device: two color names and the cube's id).
  useEffect(() => {
    if (answer) saveMixedUp(mixedNow);
  }, [answer, mixedNow]);
  const offerMarking =
    !markingLater && profile && !profile.marked && mixedNow && sameMixUp(mixedNow, previous)
      ? mixedNow
      : null;

  /** The user put dots on one color: remember it on the cube, and scan again. */
  const startMarking = (color: StickerColor) => {
    if (!decision || decision.kind === "ask") return;
    const p = decision.profile;
    if (p.id === "default" || p.id === DRAFT_ID) {
      const base =
        p.id === DRAFT_ID ? p : profileFromScan(decision.answer.faceColors, DRAFT_ID, draftName);
      saveProfile({
        ...base,
        id: newProfileId(),
        name: freeName(profiles, draftName),
        marked: color,
      });
    } else saveProfile({ ...p, marked: color });
    saveMixedUp(null);
    startScan();
  };

  /** Just before solving: remember the cube (a new one is saved; a known one learns its colors). */
  const keepProfile = () => {
    if (!decision || decision.kind === "ask") return;
    const p = decision.profile;
    if (p.id === "default") setActive("default");
    else if (p.id === DRAFT_ID) {
      saveProfile({ ...p, id: newProfileId(), name: freeName(profiles, draftName) });
    } else saveProfile(blendScan(p, decision.answer.faceColors));
  };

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
      <h1 id="scan-heading" className="text-3xl font-bold max-lg:text-2xl">
        <GuideLink anchor="feature.scan">{t("scanPage.heading")}</GuideLink>
      </h1>
      <p className="text-sm text-muted max-lg:-mt-2 lg:-mt-5">
        {t("scan.privacy")} <GuideLink anchor="privacy.camera">{t("nav.guide")}</GuideLink>
      </p>

      {rescan && (
        <p
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-accent bg-surface p-3"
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
              className="relative mx-auto w-full max-w-[min(100%,calc(75dvh*var(--aspect)))] overflow-hidden rounded-3xl border border-border bg-surface max-lg:max-w-[min(100%,calc(44dvh*var(--aspect)))]"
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
            <details className="rounded-2xl border border-border bg-surface p-3">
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
        <div className="flex flex-col gap-3 rounded-3xl border border-border bg-surface p-4">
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
        <div
          className="flex flex-col gap-3 rounded-3xl border border-border bg-surface p-4"
          data-testid="scan-mirror"
        >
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
                  onClick={() => pickMirror(c)}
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
          <div className="flex flex-col gap-3 rounded-3xl border border-border bg-surface p-4">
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
                      onClick={() => fix(picking, f)}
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
                onDone={startMarking}
                onLater={() => setMarkingLater(true)}
              />
            )}
            {answer.popped ? (
              <div
                role="alert"
                className="flex flex-col gap-2 rounded-3xl border border-danger bg-surface p-4"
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
                <ProfileNote profile={profile} draftName={draftName} onName={setDraftName} />
                {decision && decision.kind !== "ask" && (
                  <ScanToSolve
                    state={decision.cube}
                    onSolve={keepProfile}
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

/** Marking mode: two colors keep getting mixed up, so put dots on one of them. */
function MarkingCard({
  profile,
  pair,
  onDone,
  onLater,
}: {
  profile: CubeProfile;
  pair: [StickerColor, StickerColor];
  onDone: (color: StickerColor) => void;
  onLater: () => void;
}) {
  const { t } = useTranslation();
  const [a, b] = pair;
  const looks = profileLooks(profile);
  const word = (c: StickerColor) => t(`colors.${colorWord(profile, c)}`);
  return (
    <div
      className="flex flex-col gap-2 rounded-3xl border border-border bg-surface p-4"
      data-testid="scan-marking-offer"
    >
      <h2 className="text-lg font-bold">
        <GuideLink anchor="scan.marking">
          {t("scanPage.marking.title", { a: word(a), b: word(b) })}
        </GuideLink>
      </h2>
      <p className="text-sm">
        {t("scanPage.marking.text", {
          b: word(b),
          dot: t(`scanPage.marking.dot.${dotFor(looks[a], looks[b])}`),
        })}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primaryButton} onClick={() => onDone(b)}>
          {t("scanPage.marking.done")}
        </button>
        <button type="button" className={button} onClick={onLater}>
          {t("scanPage.marking.notNow")}
        </button>
      </div>
    </div>
  );
}

/** Which of your cubes this is, or (for a new one) the name to save it under. */
function ProfileNote({
  profile,
  draftName,
  onName,
}: {
  profile: CubeProfile;
  draftName: ProfileName;
  onName: (name: ProfileName) => void;
}) {
  const { t } = useTranslation();
  if (profile.id !== DRAFT_ID) {
    return (
      <p className="text-sm" data-testid="scan-profile">
        <GuideLink anchor="settings.cube-profiles">
          {t("scanPage.profile.known", { name: profileLabel(t, profile) })}
        </GuideLink>
      </p>
    );
  }
  return (
    <label className="flex flex-col gap-1 rounded-2xl bg-raised p-3" data-testid="scan-profile">
      <span className="text-sm font-semibold">{t("scanPage.profile.new")}</span>
      <select
        value={draftName}
        onChange={(e) => onName(e.target.value as ProfileName)}
        className="min-h-11 rounded-xl border border-border bg-surface px-2"
      >
        {PROFILE_NAMES.map((n) => (
          <option key={n} value={n}>
            {t(`profiles.names.${n}`)}
          </option>
        ))}
      </select>
      <span className="text-xs text-muted">{t("scanPage.profile.saved")}</span>
    </label>
  );
}

/** The profile color closest to a reading (for coloring the ring while scanning). */
function nearestSlot(color: Lab, profile: CubeProfile): StickerColor {
  const looks = profileLooks(profile);
  let best: StickerColor = STICKER_COLORS[0];
  for (const c of STICKER_COLORS) {
    if (colorDistance(color, looks[c]) < colorDistance(color, looks[best])) best = c;
  }
  return best;
}
