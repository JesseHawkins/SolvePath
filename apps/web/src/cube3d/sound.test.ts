/** Listening stops for good on Stop, even if the browser's question is answered later. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useSound } from "./sound";

function fakeStream() {
  const track = {
    stopped: false,
    stop() {
      this.stopped = true;
    },
    addEventListener() {},
  };
  return { track, getTracks: () => [track], getAudioTracks: () => [track] };
}

/** Lets a test decide when each microphone question is answered. */
let allow: ((s: ReturnType<typeof fakeStream>) => void)[] = [];
let contexts: FakeContext[] = [];

class FakeContext {
  state = "running";
  constructor() {
    contexts.push(this);
  }
  createAnalyser() {
    return { frequencyBinCount: 128 };
  }
  createMediaStreamSource() {
    return { connect() {} };
  }
  resume() {
    return Promise.resolve();
  }
  close() {
    this.state = "closed";
    return Promise.resolve();
  }
}

const sound = () => useSound.getState();

beforeEach(() => {
  allow = [];
  contexts = [];
  Object.defineProperty(globalThis, "AudioContext", { configurable: true, value: FakeContext });
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: () => new Promise((resolve) => allow.push(resolve)) },
  });
});

afterEach(() => {
  sound().stop();
  Reflect.deleteProperty(navigator, "mediaDevices");
  Reflect.deleteProperty(globalThis, "AudioContext");
});

describe("listening", () => {
  it("measures the microphone until Stop", async () => {
    const mic = fakeStream();
    const listening = sound().listen("mic");
    allow[0]!(mic);
    await listening;
    expect(sound().source).toBe("mic");
    expect(mic.track.stopped).toBe(false);
    sound().stop();
    expect(sound().source).toBe("off");
    expect(mic.track.stopped).toBe(true);
    expect(contexts.map((c) => c.state)).toEqual(["closed"]);
  });

  it("stays off when the microphone is allowed after Stop", async () => {
    const late = fakeStream();
    const listening = sound().listen("mic");
    sound().stop();
    allow[0]!(late);
    await listening;
    expect(sound().source).toBe("off");
    expect(late.track.stopped).toBe(true);
  });

  it("keeps only the last of two quick presses", async () => {
    const [first, second] = [fakeStream(), fakeStream()];
    const one = sound().listen("mic");
    const two = sound().listen("mic");
    allow[0]!(first);
    await one;
    allow[1]!(second);
    await two;
    expect(first.track.stopped).toBe(true);
    expect(second.track.stopped).toBe(false);
    sound().stop();
    expect(second.track.stopped).toBe(true);
    expect(contexts.every((c) => c.state === "closed")).toBe(true);
  });

  it("can stop a test sound while it is starting", async () => {
    const playing = sound().play("check");
    sound().stop();
    await expect(playing).resolves.toBeUndefined();
    expect(sound().source).toBe("off");
    expect(contexts.map((c) => c.state)).toEqual(["closed"]);
  });
});
