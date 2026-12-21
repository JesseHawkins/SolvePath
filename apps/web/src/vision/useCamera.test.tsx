/** The camera is on only while its picture is on the page, whatever order things happen in. */
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCamera } from "./camera";

/** A stand-in camera that remembers whether it was turned off. */
function fakeStream(id: string) {
  const listeners: (() => void)[] = [];
  const track = {
    stopped: false,
    stop() {
      this.stopped = true;
    },
    getSettings: () => ({ deviceId: id, facingMode: "user" }),
    addEventListener: (_: string, listener: () => void) => listeners.push(listener),
    /** The system took the camera away (unplugged, or allowed no more). */
    end: () => listeners.forEach((listener) => listener()),
  };
  return { id, track, getTracks: () => [track], getVideoTracks: () => [track] };
}
type FakeStream = ReturnType<typeof fakeStream>;

/** Every time the page asked for a camera: what it asked for, and how to answer. */
let asks: { video: MediaTrackConstraints; allow: (s: FakeStream) => Promise<void> }[] = [];
const play = vi.fn<() => Promise<void>>();

function Page({ showing = true }: { showing?: boolean }) {
  const { attachVideo, choose, start, status } = useCamera();
  return (
    <>
      <button onClick={() => void start()}>start</button>
      <button onClick={() => choose("back")}>back camera</button>
      <output>{status}</output>
      {showing && <video ref={attachVideo} muted data-testid="video" />}
    </>
  );
}

/** Runs something and lets the promises it started settle. */
const settle = (run: () => void) =>
  act(async () => {
    run();
    await Promise.resolve();
  });
const press = (name: string) => settle(() => screen.getByText(name).click());
const status = () => screen.getByRole("status").textContent;
const picture = () => screen.getByTestId<HTMLVideoElement>("video").srcObject;

beforeEach(() => {
  localStorage.clear();
  asks = [];
  play.mockReset().mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      enumerateDevices: () => Promise.resolve([]),
      getUserMedia: ({ video }: { video: MediaTrackConstraints }) =>
        new Promise((resolve) => {
          asks.push({
            video,
            allow: (s) => settle(() => resolve(s)),
          });
        }),
    },
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "mediaDevices");
});

describe("useCamera", () => {
  it("turns off a camera that is allowed after the page was left", async () => {
    const page = render(<Page />);
    await press("start");
    page.unmount();
    const late = fakeStream("late");
    await asks[0]!.allow(late);
    expect(late.track.stopped).toBe(true);
  });

  it("turns off when its picture leaves the page, and back on when it returns", async () => {
    const page = render(<Page />);
    await press("start");
    const first = fakeStream("first");
    await asks[0]!.allow(first);
    expect(status()).toBe("on");

    await settle(() => page.rerender(<Page showing={false} />));
    expect(first.track.stopped).toBe(true);
    expect(status()).toBe("off");

    await settle(() => page.rerender(<Page />));
    const second = fakeStream("second");
    await asks[1]!.allow(second);
    expect(status()).toBe("on");
    expect(picture()).toBe(second);
    expect(second.track.stopped).toBe(false);
  });

  it("stays off when the picture returns if it was never turned on", async () => {
    const page = render(<Page showing={false} />);
    await settle(() => page.rerender(<Page />));
    expect(asks).toHaveLength(0);
  });

  it("turns off if the picture can't play", async () => {
    render(<Page />);
    play.mockRejectedValue(new DOMException("no", "NotSupportedError"));
    await press("start");
    const stream = fakeStream("broken");
    await asks[0]!.allow(stream);
    expect(status()).toBe("error");
    expect(stream.track.stopped).toBe(true);
  });

  it("uses the camera picked while another one was still starting", async () => {
    render(<Page />);
    await press("start");
    await press("back camera");
    const front = fakeStream("front");
    const back = fakeStream("back");
    await asks[1]!.allow(back);
    await asks[0]!.allow(front);
    expect(asks[1]!.video.facingMode).toEqual({ ideal: "environment" });
    expect(front.track.stopped).toBe(true);
    expect(back.track.stopped).toBe(false);
    expect(picture()).toBe(back);
    expect(status()).toBe("on");
  });

  it("offers to start again when the system takes the camera away", async () => {
    render(<Page />);
    await press("start");
    const stream = fakeStream("unplugged");
    await asks[0]!.allow(stream);
    await settle(() => stream.track.end());
    expect(status()).toBe("off");
  });
});
