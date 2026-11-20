/**
 * Inspection beeps, made with the Web Audio API (no sound files, nothing sent anywhere).
 * Browsers only allow sound after a tap or key press, so `wakeAudio()` is called from one.
 */
let audio: AudioContext | null = null;

export function wakeAudio(): void {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
  } catch {
    audio = null;
  }
}

/** `count` short beeps. */
export function beep(count: number): void {
  if (!audio) return;
  const start = audio.currentTime;
  for (let i = 0; i < count; i++) {
    const at = start + i * 0.18;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(0.25, at + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
    tone.connect(volume).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 0.13);
  }
}
