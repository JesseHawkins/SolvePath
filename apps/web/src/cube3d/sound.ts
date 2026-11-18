/**
 * Sound for the UV look: how loud the music is, in a few bands from low to high.
 *
 * Two places to listen: the microphone, or sound shared from a browser tab or
 * the whole computer (music that's already playing). Either way the sound is
 * only measured, inside this device, a frame at a time. It is never recorded,
 * saved, or sent anywhere. It only runs after you press a button, and it stops
 * when you press Stop, pick another look, or leave the cube.
 */
import { create } from "zustand";

export type SoundSource = "off" | "mic" | "shared";
export type SoundProblem = "denied" | "no-sound" | "unsupported" | null;

interface SoundStore {
  source: SoundSource;
  problem: SoundProblem;
  listen: (source: "mic" | "shared") => Promise<void>;
  stop: () => void;
}

let context: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let stream: MediaStream | null = null;
let bins: Uint8Array<ArrayBuffer> | null = null;

/** True if this browser can share another tab's or the computer's sound. */
export function canShareSound(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia;
}

export function canUseMic(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

function release() {
  for (const track of stream?.getTracks() ?? []) track.stop();
  stream = null;
  analyser = null;
  bins = null;
  void context?.close();
  context = null;
}

export const useSound = create<SoundStore>()((set, get) => ({
  source: "off",
  problem: null,
  listen: async (source) => {
    get().stop();
    try {
      let s: MediaStream;
      if (source === "mic") {
        if (!canUseMic()) throw new Error("unsupported");
        s = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
          video: false,
        });
      } else {
        if (!canShareSound()) throw new Error("unsupported");
        // Browsers only share sound along with a picture. We never look at the picture.
        s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        for (const track of s.getVideoTracks()) track.stop();
        if (s.getAudioTracks().length === 0) {
          for (const track of s.getTracks()) track.stop();
          set({ source: "off", problem: "no-sound" });
          return;
        }
      }
      stream = s;
      context = new AudioContext();
      analyser = context.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.75;
      // Measured only: not connected to the speakers, so nothing plays twice or echoes.
      context.createMediaStreamSource(s).connect(analyser);
      bins = new Uint8Array(analyser.frequencyBinCount);
      // Sharing stopped from the browser's own bar.
      for (const track of s.getAudioTracks()) track.addEventListener("ended", () => get().stop());
      set({ source, problem: null });
    } catch (e) {
      release();
      const unsupported = e instanceof Error && e.message === "unsupported";
      set({ source: "off", problem: unsupported ? "unsupported" : "denied" });
    }
  },
  stop: () => {
    release();
    if (get().source !== "off") set({ source: "off" });
  },
}));

export const BAND_COUNT = 48;

/**
 * Fills `out` (BAND_COUNT numbers, 0 to 1) with how loud each band is now, low
 * notes first. False (and all zeros) when nothing is listening.
 */
export function readBands(out: Float32Array): boolean {
  if (!analyser || !bins) {
    out.fill(0);
    return false;
  }
  analyser.getByteFrequencyData(bins);
  // Most music lives in the lower bins, so the bands get wider going up.
  const n = bins.length;
  for (let b = 0; b < out.length; b++) {
    const from = Math.floor(n * (b / out.length) ** 2);
    const to = Math.max(from + 1, Math.floor(n * ((b + 1) / out.length) ** 2));
    let sum = 0;
    for (let i = from; i < to; i++) sum += bins[i]!;
    out[b] = sum / (to - from) / 255;
  }
  return true;
}

/** Stops listening a moment after the last cube goes away (a page change keeps it going). */
let users = 0;
let stopTimer: ReturnType<typeof setTimeout> | null = null;
export function holdSound(): () => void {
  users++;
  if (stopTimer) clearTimeout(stopTimer);
  stopTimer = null;
  return () => {
    users--;
    if (users === 0) stopTimer = setTimeout(() => useSound.getState().stop(), 1500);
  };
}
