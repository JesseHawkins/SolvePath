/**
 * Sound for the UV look: how loud the music is, in a few bands from low to high.
 *
 * Places to listen: the microphone, sound shared from a browser tab or the
 * whole computer (music that's already playing), or our own test sounds
 * (music.ts), which play out loud and feed the cube directly. Either way the sound is
 * only measured, inside this device, a frame at a time. It is never recorded,
 * saved, or sent anywhere. It only runs after you press a button, and it stops
 * when you press Stop, pick another look, or leave the cube.
 */
import { create } from "zustand";
import { demoSong, soundCheck, type SoundPart } from "./music";

export type SoundSource = "off" | "mic" | "shared" | "check" | "song";
export type { SoundPart };
export type SoundProblem = "denied" | "no-sound" | "unsupported" | null;

interface SoundStore {
  source: SoundSource;
  problem: SoundProblem;
  /** Test sounds: which part is playing now. */
  part: SoundPart | null;
  listen: (source: "mic" | "shared") => Promise<void>;
  /** Plays a test sound out loud, and the cube moves to it. */
  play: (sound: "check" | "song") => Promise<void>;
  stop: () => void;
}

let context: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let stream: MediaStream | null = null;
let bins: Uint8Array<ArrayBuffer> | null = null;
let timers: ReturnType<typeof setTimeout>[] = [];
/**
 * Goes up every time sound stops. The browser can take a while to ask about the
 * microphone, so a request checks its turn is still on before it starts listening.
 */
let turn = 0;

/** True if this browser can share another tab's or the computer's sound. */
export function canShareSound(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia;
}

export function canUseMic(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

function makeAnalyser(ctx: AudioContext): AnalyserNode {
  const a = ctx.createAnalyser();
  a.fftSize = 256;
  a.smoothingTimeConstant = 0.75;
  bins = new Uint8Array(a.frequencyBinCount);
  return a;
}

function release() {
  turn++;
  for (const timer of timers) clearTimeout(timer);
  timers = [];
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
  part: null,
  play: async (sound) => {
    get().stop();
    const mine = turn;
    context = new AudioContext();
    try {
      await context.resume();
    } catch (e) {
      if (mine !== turn) return;
      throw e;
    }
    if (mine !== turn) return;
    analyser = makeAnalyser(context);
    // Everything goes to the cube at full strength, and to the speakers more quietly.
    const bus = context.createGain();
    const speakers = context.createGain();
    speakers.gain.value = 0.35;
    bus.connect(analyser);
    bus.connect(speakers);
    speakers.connect(context.destination);
    const start = context.currentTime + 0.1;
    const piece = (sound === "check" ? soundCheck : demoSong)(context, bus, start);
    set({ source: sound, problem: null, part: piece.parts[0]?.part ?? null });
    for (const { part, at } of piece.parts.slice(1)) {
      timers.push(setTimeout(() => set({ part }), (at + 0.1) * 1000));
    }
    timers.push(setTimeout(() => get().stop(), (piece.length + 0.2) * 1000));
  },
  listen: async (source) => {
    get().stop();
    const mine = turn;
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
        if (mine === turn && s.getAudioTracks().length === 0) {
          for (const track of s.getTracks()) track.stop();
          set({ source: "off", problem: "no-sound" });
          return;
        }
      }
      if (mine !== turn) {
        for (const track of s.getTracks()) track.stop();
        return;
      }
      stream = s;
      context = new AudioContext();
      analyser = makeAnalyser(context);
      // Measured only: not connected to the speakers, so nothing plays twice or echoes.
      context.createMediaStreamSource(s).connect(analyser);
      // Sharing stopped from the browser's own bar.
      for (const track of s.getAudioTracks()) track.addEventListener("ended", () => get().stop());
      set({ source, problem: null });
    } catch (e) {
      if (mine !== turn) return;
      release();
      const unsupported = e instanceof Error && e.message === "unsupported";
      set({ source: "off", problem: unsupported ? "unsupported" : "denied" });
    }
  },
  stop: () => {
    release();
    if (get().source !== "off" || get().part !== null) set({ source: "off", part: null });
  },
}));

export const BAND_COUNT = 48;

/**
 * The three groups the cube listens to, as bands [from, to): low notes (up to
 * about 500 Hz) move the corners, middle notes (about 600 Hz to 4 kHz) the
 * edges, and high notes (about 6 to 16 kHz) the centers.
 */
export const PIECE_GROUPS = {
  corners: [0, 6],
  edges: [8, 20],
  centers: [24, 40],
} as const satisfies Record<string, readonly [number, number]>;
export type PieceGroup = keyof typeof PIECE_GROUPS;

const latest: Record<PieceGroup, number> = { corners: 0, edges: 0, centers: 0 };

/** How loud each group was at the last frame the cube drew (0 to 1). */
export function groupLevels(): Readonly<Record<PieceGroup, number>> {
  return latest;
}

/** The average of `bands` over one group. */
export function groupLevel(bands: Float32Array, group: PieceGroup): number {
  const [from, to] = PIECE_GROUPS[group];
  let sum = 0;
  for (let b = from; b < to; b++) sum += bands[b]!;
  return sum / (to - from);
}

/**
 * Fills `out` (BAND_COUNT numbers, 0 to 1) with how loud each band is now, low
 * notes first. False (and all zeros) when nothing is listening.
 */
export function readBands(out: Float32Array): boolean {
  if (!analyser || !bins) {
    out.fill(0);
    latest.corners = latest.edges = latest.centers = 0;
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
  for (const g of Object.keys(PIECE_GROUPS) as PieceGroup[]) latest[g] = groupLevel(out, g);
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
