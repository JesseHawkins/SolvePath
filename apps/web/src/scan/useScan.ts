/** The Scan page's logic, apart from how it looks. */
import {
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
import { asNew, decide, DRAFT_ID, redecide, type ScanDecision } from "./decide";
import { loadMixedUp, sameMixUp, saveMixedUp, type MixedUp } from "./mixedUp";
import {
  allProfiles,
  freeName,
  newProfileId,
  PROFILE_NAMES,
  useActiveProfile,
  useProfiles,
  type ProfileName,
} from "../settings/profiles";
import type { useCamera } from "../vision/camera";
import { grabFrame, saveMirror, savedMirror, useFramePump } from "../vision/camera";
import { useVisionWorker } from "../vision/useVisionWorker";
import type { CornerWorkerFrame } from "../vision/worker";

/** The profile color closest to a reading (for coloring the ring while scanning). */
function nearestSlot(color: Lab, profile: CubeProfile): StickerColor {
  const looks = profileLooks(profile);
  let best: StickerColor = STICKER_COLORS[0];
  for (const c of STICKER_COLORS) {
    if (colorDistance(color, looks[c]) < colorDistance(color, looks[best])) best = c;
  }
  return best;
}

/**
 * Everything behind the Scan page: running the scan, working out which cube it is, fixing
 * squares, and marking mode. `paused` is true while the camera isn't wanted (the lesson).
 */
export function useScan(
  camera: Pick<ReturnType<typeof useCamera>, "video" | "status" | "deviceId">,
  paused: boolean,
) {
  const { deviceId } = camera;
  const active = useActiveProfile();
  const profiles = useProfiles((s) => s.profiles);
  const saveProfile = useProfiles((s) => s.save);
  const setActive = useProfiles((s) => s.setActive);

  const [frame, setFrame] = useState<CornerWorkerFrame | null>(null);
  /** Each side's center color as read so far (for the ring), in the order read. */
  const [sides, setSides] = useState<string[]>([]);
  const [flashes, setFlashes] = useState(0);
  /** What the scan read, before any fixes (tap-to-fix always starts from it). */
  const [scanned, setScanned] = useState<ScanAnswer | null>(null);
  const [pins, setPins] = useState<Pins>({});
  const [decision, setDecision] = useState<ScanDecision | null>(null);
  const [failed, setFailed] = useState(false);
  const broken = useCallback(() => setFailed(true), []);
  const vision = useVisionWorker(broken);
  const [picking, setPicking] = useState<number | null>(null);
  const [draftName, setDraftName] = useState<ProfileName>("speed");
  /** Tap-to-fix changes so far (each square's old color and the one picked). */
  const [fixes, setFixes] = useState<{ from: Face; to: Face }[]>([]);
  /** The colors the scan before this one mixed up (marking mode's trigger). */
  const [previous, setPrevious] = useState<MixedUp | null>(null);
  const [markingLater, setMarkingLater] = useState(false);
  /** Whether the camera's flip was unknown for this scan (then a good scan settles it). */
  const flipUnknown = useRef(false);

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
    await vision().startCornerScan({
      mirrored: saved ?? "unknown",
      knownColors: knownColorsOf(active),
      profile: active,
      mode: "auto",
      markedColor: active.marked ? profileLooks(active)[active.marked] : null,
    });
  }, [vision, deviceId, active]);
  /**
   * The `beginScan` that started the scan in the worker, or null before the first picture.
   * It's a new function for another camera or cube, and then the scan starts over.
   */
  const started = useRef<typeof beginScan | null>(null);

  const startScan = () => {
    reset();
    started.current = null;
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
      if (started.current !== beginScan) {
        started.current = beginScan;
        setSides([]);
        await beginScan();
      }
      const report = await vision().cornerFrame(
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

  const scanning = camera.status === "on" && !paused && !decision && !failed;
  useFramePump(camera.video, scanning, onFrame, broken);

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

  return {
    active,
    frame,
    sides,
    flashes,
    failed,
    startScan,
    decision,
    answer,
    profile,
    slots,
    hexes,
    netColors,
    picking,
    setPicking,
    fix,
    pickMirror,
    draftName,
    setDraftName,
    keepProfile,
    offerMarking,
    startMarking,
    notNow: () => setMarkingLater(true),
  };
}
