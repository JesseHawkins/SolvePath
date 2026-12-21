/**
 * The camera: turning it on and off, and sending frames to the vision worker.
 *
 * Video is never recorded, saved, or uploaded. Each frame is shrunk, handed
 * to the worker, read once, and thrown away (PLAN.md 5.1).
 */
import { useCallback, useEffect, useRef, useState } from "react";

export type CameraStatus = "off" | "starting" | "on" | "denied" | "missing" | "error";

/**
 * Which camera to use: the one facing you ("front", like a selfie), the one on
 * the back ("back"), or one camera picked by its id ("device:<id>"), for phones
 * with several back lenses or a computer with a plug-in webcam.
 */
export type CameraChoice = "front" | "back" | `device:${string}`;
export const CAMERA_KEY = "solvepath.scan.camera";

export function isCameraChoice(value: unknown): value is CameraChoice {
  return (
    value === "front" ||
    value === "back" ||
    (typeof value === "string" && value.startsWith("device:") && value.length > 7)
  );
}

export function savedCameraChoice(): CameraChoice {
  const v = localStorage.getItem(CAMERA_KEY);
  return isCameraChoice(v) ? v : "front";
}

/**
 * What to ask the browser for. Front and back are wishes ("ideal"), so a
 * computer with one camera still gets it; a picked camera must be that one.
 */
export function cameraConstraints(choice: CameraChoice): MediaTrackConstraints {
  const size = { width: { ideal: 1280 }, height: { ideal: 720 } };
  if (choice.startsWith("device:")) return { ...size, deviceId: { exact: choice.slice(7) } };
  return { ...size, facingMode: { ideal: choice === "back" ? "environment" : "user" } };
}

export interface CameraInfo {
  deviceId: string;
  /** The camera's name, if the browser shares it (some, like Brave, may not). */
  label: string;
}

/** Frames per second we send to the worker. */
export const PUMP_FPS = 12;
/** The short side of the picture the worker gets, in pixels. */
export const PROCESS_SHORT_SIDE = 270;

function stopTracks(stream: MediaStream | null) {
  for (const track of stream?.getTracks() ?? []) track.stop();
}

/** Opens the chosen camera. A picked one that's gone (unplugged, or a new id): the front one. */
async function openCamera(choice: CameraChoice, stillWanted: () => boolean): Promise<MediaStream> {
  const open = (c: CameraChoice) =>
    navigator.mediaDevices.getUserMedia({ audio: false, video: cameraConstraints(c) });
  try {
    return await open(choice);
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    if (!choice.startsWith("device:") || name === "NotAllowedError" || !stillWanted()) throw error;
    return open("front");
  }
}

/**
 * The camera, tied to the <video> element that shows it. It is only on while
 * that element is on the page: when the element goes away the camera turns
 * off, and when it comes back (a second scan) the camera turns on again.
 */
export function useCamera() {
  // The <video> element: a ref to change it, and state so the page re-renders when it appears.
  const element = useRef<HTMLVideoElement | null>(null);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  /** True from start() until stop() or a failure, even while the picture is off the page. */
  const wanted = useRef(false);
  /**
   * Goes up with every start and stop. People can leave, stop, or pick another
   * camera while the browser is still asking, so an answer to an old turn is
   * turned off at once.
   */
  const turn = useRef(0);
  const [status, setStatus] = useState<CameraStatus>("off");
  const [deviceId, setDeviceId] = useState<string | null>(null);
  /** Which way the camera in use faces, if the browser says: "user" (toward you) or "environment". */
  const [facing, setFacing] = useState<string | null>(null);
  /** Every camera on this device (known once the camera has been allowed). */
  const [cameras, setCameras] = useState<CameraInfo[]>([]);
  const [choice, setChoiceState] = useState<CameraChoice>(savedCameraChoice);
  const choiceRef = useRef(choice);

  const turnOff = useCallback((next: CameraStatus) => {
    turn.current++;
    stopTracks(streamRef.current);
    streamRef.current = null;
    if (element.current) element.current.srcObject = null;
    setStatus(next);
  }, []);

  const stop = useCallback(() => {
    wanted.current = false;
    turnOff("off");
  }, [turnOff]);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("missing");
      return;
    }
    wanted.current = true;
    turnOff("starting");
    const mine = turn.current;
    const current = () => mine === turn.current;
    try {
      const stream = await openCamera(choiceRef.current, current);
      if (!current()) {
        stopTracks(stream);
        return;
      }
      // From here on, whoever starts the next turn stops this stream.
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      // The system took the camera away (unplugged, or no longer allowed).
      track?.addEventListener("ended", () => {
        if (current()) stop();
      });
      const settings = track?.getSettings();
      setDeviceId(settings?.deviceId ?? null);
      setFacing(settings?.facingMode ?? null);
      // Now that the camera is allowed, the browser lists every camera (with names, mostly).
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (!current()) return;
      setCameras(
        devices
          .filter((d) => d.kind === "videoinput" && d.deviceId)
          .map((d) => ({ deviceId: d.deviceId, label: d.label })),
      );
      const el = element.current;
      if (el) {
        el.srcObject = stream;
        await el.play();
      }
      if (current()) setStatus("on");
    } catch (error) {
      if (!current()) return;
      wanted.current = false;
      const name = error instanceof DOMException ? error.name : "";
      turnOff(
        name === "NotAllowedError" ? "denied" : name === "NotFoundError" ? "missing" : "error",
      );
    }
  }, [stop, turnOff]);

  /** Put this on the <video> element as its `ref`. */
  const attachVideo = useCallback(
    (el: HTMLVideoElement | null) => {
      if (!el) turnOff("off");
      element.current = el;
      setVideo(el);
      if (el && wanted.current) void start();
    },
    [start, turnOff],
  );

  /** Picks a camera (saved on this device). If the camera is on or starting, switches to it now. */
  const choose = useCallback(
    (next: CameraChoice) => {
      choiceRef.current = next;
      setChoiceState(next);
      localStorage.setItem(CAMERA_KEY, next);
      if (wanted.current) void start();
    },
    [start],
  );

  return { attachVideo, video, status, deviceId, facing, cameras, choice, choose, start, stop };
}

let fallbackCanvas: HTMLCanvasElement | null = null;

/** A small copy of the current video frame, ready to move to the worker. */
export async function grabFrame(video: HTMLVideoElement): Promise<ImageBitmap | null> {
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) return null;
  const scale = PROCESS_SHORT_SIDE / Math.min(w, h);
  const width = Math.round(w * scale);
  const height = Math.round(h * scale);
  try {
    return await createImageBitmap(video, {
      resizeWidth: width,
      resizeHeight: height,
      resizeQuality: "medium",
    });
  } catch {
    // Some browsers can't shrink while copying: shrink on a small canvas instead.
    fallbackCanvas ??= document.createElement("canvas");
    fallbackCanvas.width = width;
    fallbackCanvas.height = height;
    fallbackCanvas.getContext("2d")?.drawImage(video, 0, 0, width, height);
    return createImageBitmap(fallbackCanvas);
  }
}

/** One frame can fail (while the camera changes, say). This many in a row won't get better. */
const FAILED_FRAMES = 5;

/**
 * Calls `onFrame` about PUMP_FPS times a second while `active`. Never runs
 * two at once: if the last frame isn't done, this one is skipped. If frame after
 * frame fails, it stops and calls `onBroken`.
 */
export function useFramePump(
  video: HTMLVideoElement | null,
  active: boolean,
  onFrame: (video: HTMLVideoElement) => Promise<void>,
  onBroken: () => void,
) {
  const handlers = useRef({ onFrame, onBroken });
  useEffect(() => {
    handlers.current = { onFrame, onBroken };
  }, [onFrame, onBroken]);

  useEffect(() => {
    if (!video || !active) return;
    let stopped = false;
    let busy = false;
    let failed = 0;
    let last = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let callbackId: number | undefined;
    const tick = () => {
      if (stopped) return;
      const now = performance.now();
      if (!busy && now - last >= 1000 / PUMP_FPS - 5) {
        last = now;
        busy = true;
        handlers.current
          .onFrame(video)
          .then(
            () => {
              failed = 0;
            },
            () => {
              if (stopped || ++failed < FAILED_FRAMES) return;
              stopped = true;
              handlers.current.onBroken();
            },
          )
          .finally(() => {
            busy = false;
          });
      }
      schedule();
    };
    const schedule = () => {
      if ("requestVideoFrameCallback" in video) callbackId = video.requestVideoFrameCallback(tick);
      else timer = setTimeout(tick, 1000 / PUMP_FPS);
    };
    schedule();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      if (callbackId !== undefined && "cancelVideoFrameCallback" in video) {
        video.cancelVideoFrameCallback(callbackId);
      }
    };
  }, [video, active]);
}

/** Which way each camera's picture faces, saved on this device only. */
const CAMERAS_KEY = "solvepath.cameras";

function readCameras(): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CAMERAS_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function savedMirror(deviceId: string | null): boolean | null {
  if (!deviceId) return null;
  const v = readCameras()[deviceId];
  return typeof v === "boolean" ? v : null;
}

export function saveMirror(deviceId: string | null, mirrored: boolean): void {
  if (!deviceId) return;
  localStorage.setItem(CAMERAS_KEY, JSON.stringify({ ...readCameras(), [deviceId]: mirrored }));
}
