/**
 * Test sounds for the UV look, made on the spot with Web Audio (no files).
 *
 * The cube listens in three groups (sound.ts, PIECE_GROUPS): low notes move
 * the corners, middle notes the edges, high notes the centers. The sound
 * check plays each group on its own; the demo song (an original tune, made
 * here by code) brings them in one at a time, then all together.
 */
export type SoundPart = "low" | "mid" | "high" | "all";

export interface Scheduled {
  /** When each part starts, in seconds from the start. */
  parts: { part: SoundPart; at: number }[];
  /** How long it plays, in seconds. */
  length: number;
}

const noise = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noise.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.set(ctx, buffer);
  }
  return buffer;
}

/** A gain that rises fast and fades out: the shape of a plucked or hit note. */
function envelope(ctx: BaseAudioContext, out: AudioNode, t: number, level: number, length: number) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  g.connect(out);
  return g;
}

function tone(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  freq: number,
  length: number,
  level: number,
  type: OscillatorType = "sine",
  lowpass?: number,
) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  let into: AudioNode = envelope(ctx, out, t, level, length);
  if (lowpass) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = lowpass;
    f.connect(into);
    into = f;
  }
  osc.connect(into);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

/** A bass drum: a low sine that drops fast. */
function kick(ctx: BaseAudioContext, out: AudioNode, t: number) {
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  osc.connect(envelope(ctx, out, t, 0.9, 0.42));
  osc.start(t);
  osc.stop(t + 0.5);
}

/** Filtered noise: hi-hats (high pass) or a snare (band around 2 kHz). */
function hit(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  kind: "hat" | "snare",
  length: number,
  level: number,
) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const f = ctx.createBiquadFilter();
  f.type = kind === "hat" ? "highpass" : "bandpass";
  f.frequency.value = kind === "hat" ? 8000 : 2000;
  f.Q.value = kind === "hat" ? 0.7 : 0.8;
  src.connect(f);
  f.connect(envelope(ctx, out, t, level, length));
  src.start(t, Math.random() * 0.5);
  src.stop(t + length + 0.05);
}

const BEAT = 0.5; // 120 beats a minute
const BAR = BEAT * 4;
const STEP = BEAT / 4;

/** The sound check: low notes, then middle notes, then high notes, five seconds each. */
export function soundCheck(ctx: BaseAudioContext, out: AudioNode, t0: number): Scheduled {
  const part = 5;
  const gap = 0.6;
  // Low: a bass drum on every beat, and a deep bass note (55 and 82 Hz).
  for (let b = 0; b < part / BEAT; b++) {
    const t = t0 + b * BEAT;
    kick(ctx, out, t);
    tone(ctx, out, t + BEAT / 2, b % 2 ? 82.4 : 55, 0.3, 0.5, "sawtooth", 260);
  }
  // Middle: chords and a tune between 700 Hz and 2.6 kHz.
  const mid = t0 + part + gap;
  const chords = [
    [880, 1046.5, 1318.5],
    [698.5, 880, 1046.5],
  ];
  for (let b = 0; b < part / BEAT; b++) {
    const t = mid + b * BEAT;
    const chord = chords[Math.floor(b / 4) % 2]!;
    for (const f of chord) tone(ctx, out, t, f, 0.35, 0.18, "triangle");
    tone(ctx, out, t + BEAT / 2, chord[b % 3]! * 2, 0.2, 0.12, "square", 3500);
  }
  // High: hi-hats and sparkly notes between 6 and 11 kHz.
  const high = mid + part + gap;
  for (let s = 0; s < part / STEP; s++) {
    const t = high + s * STEP;
    if (s % 2 === 0) hit(ctx, out, t, "hat", 0.06, 0.5);
    tone(ctx, out, t, [7040, 8372, 9397, 10548][s % 4]!, 0.1, 0.08);
  }
  return {
    parts: [
      { part: "low", at: 0 },
      { part: "mid", at: part + gap },
      { part: "high", at: 2 * (part + gap) },
    ],
    length: 3 * part + 2 * gap,
  };
}

/** Am, F, C, G: the bass note, the chord, and the chord again way up high (for sparkles). */
const PROGRESSION = [
  { bass: 55, chord: [880, 1046.5, 1318.5] },
  { bass: 43.65, chord: [698.5, 880, 1046.5] },
  { bass: 65.41, chord: [784, 1046.5, 1318.5] },
  { bass: 49, chord: [784, 987.8, 1174.7] },
];
const ARPEGGIO = [0, 1, 2, 1, 0, 2, 1, 2];

/**
 * The demo song, 46 seconds. Bars 1 to 4: high notes only (centers). 5 to 8:
 * drums and bass (corners). 9 to 12: chords and a tune (edges). 13 to 22:
 * everything. Then one last hit.
 */
export function demoSong(ctx: BaseAudioContext, out: AudioNode, t0: number): Scheduled {
  const bars = 22;
  for (let bar = 0; bar < bars; bar++) {
    const { bass, chord } = PROGRESSION[bar % 4]!;
    const start = t0 + bar * BAR;
    const highs = bar < 4 || bar >= 12;
    const lows = (bar >= 4 && bar < 8) || bar >= 12;
    const mids = bar >= 8;
    for (let s = 0; s < 16; s++) {
      const t = start + s * STEP;
      if (highs) {
        if (s % 2 === 0) hit(ctx, out, t, "hat", s % 4 === 2 ? 0.12 : 0.05, 0.45);
        if (s % 3 === 0) tone(ctx, out, t, chord[s % 3]! * 8, 0.12, 0.06);
      }
      if (lows) {
        if (s % 4 === 0) kick(ctx, out, t);
        if (s % 2 === 0)
          tone(ctx, out, t, s % 4 === 2 ? bass * 2 : bass, 0.22, 0.45, "sawtooth", 300);
      }
      if (mids) {
        // Chord hits on the off-beats, and a tune going up and down the chord.
        if (s % 4 === 2) for (const f of chord) tone(ctx, out, t, f, 0.25, 0.14, "triangle");
        if (s % 2 === 0 && bar >= 10) {
          tone(ctx, out, t, chord[ARPEGGIO[s / 2]!]! * 2, 0.18, 0.09, "square", 3500);
        }
        if (bar >= 12 && (s === 4 || s === 12)) hit(ctx, out, t, "snare", 0.18, 0.5);
      }
    }
  }
  // The last hit: everything at once, ringing out.
  const end = t0 + bars * BAR;
  kick(ctx, out, end);
  tone(ctx, out, end, 55, 1.6, 0.5, "sawtooth", 300);
  for (const f of PROGRESSION[0]!.chord) tone(ctx, out, end, f, 1.8, 0.14, "triangle");
  hit(ctx, out, end, "hat", 1.2, 0.4);
  return {
    parts: [
      { part: "high", at: 0 },
      { part: "low", at: 4 * BAR },
      { part: "mid", at: 8 * BAR },
      { part: "all", at: 12 * BAR },
    ],
    length: bars * BAR + 2,
  };
}
