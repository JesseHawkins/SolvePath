import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  calloutsBetween,
  IDLE,
  inspectionPenalty,
  isBusy,
  step,
  type TimerEvent,
  type TimerOptions,
  type TimerState,
} from "./machine";

const PLAIN: TimerOptions = { holdMs: 300, inspection: false, phases: 1 };
const INSPECT: TimerOptions = { holdMs: 300, inspection: true, phases: 1 };

function run(events: TimerEvent[], options: TimerOptions, from: TimerState = IDLE) {
  return events.reduce((s, e) => step(s, e, options), from);
}
const press = (at: number): TimerEvent => ({ type: "press", at });
const release = (at: number): TimerEvent => ({ type: "release", at });
const tick = (at: number): TimerEvent => ({ type: "tick", at });

describe("timer without inspection", () => {
  it("holds, arms after the hold time, starts on release, stops on a press", () => {
    let s = run([press(0)], PLAIN);
    expect(s.kind).toBe("holding");
    s = run([tick(299)], PLAIN, s);
    expect(s.kind).toBe("holding");
    s = run([tick(300)], PLAIN, s);
    expect(s.kind).toBe("armed");
    s = run([release(400), press(12_745)], PLAIN, s);
    expect(s).toEqual({
      kind: "stopped",
      released: false,
      result: { timeMs: 12_345, penalty: "ok", splits: [], inspectionMs: null },
    });
    // Letting go of the stopping key does nothing but get ready for the next solve.
    s = run([release(12_800)], PLAIN, s);
    expect(s.kind).toBe("stopped");
    s = run([press(13_000)], PLAIN, s);
    expect(s.kind).toBe("holding");
  });

  it("letting go too soon goes back to waiting", () => {
    expect(run([press(0), tick(100), release(200)], PLAIN)).toEqual(IDLE);
  });

  it("a press can arm by itself, without a tick", () => {
    expect(run([press(0), press(500)], PLAIN).kind).toBe("armed");
  });

  it("with no hold time, a press arms straight away", () => {
    expect(run([press(0)], { ...PLAIN, holdMs: 0 }).kind).toBe("armed");
  });

  it("a stopped key that's still down can't start a new hold", () => {
    const s = run([press(0), tick(300), release(300), press(1000), press(1100)], PLAIN);
    expect(s.kind).toBe("stopped");
  });

  it("phases: each press marks a split, the last one stops", () => {
    const s = run(
      [press(0), tick(300), release(1000), press(3000), press(9000), press(10_000), press(11_500)],
      { ...PLAIN, phases: 4 },
    );
    expect(s.kind).toBe("stopped");
    if (s.kind !== "stopped") return;
    expect(s.result.timeMs).toBe(10_500);
    expect(s.result.splits).toEqual([2000, 6000, 1000, 1500]);
  });

  it("Escape gives up a hold but never a running solve", () => {
    expect(run([press(0), { type: "cancel" }], PLAIN)).toEqual(IDLE);
    const running = run([press(0), tick(300), release(300)], PLAIN);
    expect(step(running, { type: "cancel" }, PLAIN)).toBe(running);
  });
});

describe("timer with inspection", () => {
  it("press and let go starts inspection; hold, let go starts the solve", () => {
    let s = run([press(0), release(100)], INSPECT);
    expect(s).toEqual({ kind: "inspecting", inspectStart: 100 });
    expect(isBusy(s)).toBe(true);
    s = run([press(5000), tick(5300), release(5400), press(20_400)], INSPECT, s);
    expect(s.kind).toBe("stopped");
    if (s.kind !== "stopped") return;
    expect(s.result).toEqual({ timeMs: 15_000, penalty: "ok", splits: [], inspectionMs: 5300 });
  });

  it("letting go too soon during inspection keeps inspecting", () => {
    const s = run([press(0), release(0), press(1000), release(1100)], INSPECT);
    expect(s).toEqual({ kind: "inspecting", inspectStart: 0 });
  });

  it("starting after 15 s is +2, after 17 s is a DNF without starting", () => {
    const late = run([press(0), release(0), press(15_500), tick(15_800), release(16_000)], INSPECT);
    expect(late.kind === "running" && late.penalty).toBe("plus2");
    const tooLate = run([press(0), release(0), tick(17_001)], INSPECT);
    expect(tooLate.kind === "stopped" && tooLate.result.penalty).toBe("dnf");
    // Even while holding to start.
    const holding = run([press(0), release(0), press(16_900), tick(17_050)], INSPECT);
    expect(holding.kind === "stopped" && holding.result.penalty).toBe("dnf");
  });

  it("penalties at the edges (WCA: over 15 s is +2, over 17 s is DNF)", () => {
    expect(inspectionPenalty(15_000)).toBe("ok");
    expect(inspectionPenalty(15_001)).toBe("plus2");
    expect(inspectionPenalty(17_000)).toBe("plus2");
    expect(inspectionPenalty(17_001)).toBe("dnf");
  });

  it("callouts at 8 and 12 seconds, each once", () => {
    expect(calloutsBetween(0, 7999)).toEqual([]);
    expect(calloutsBetween(7999, 8000)).toEqual([8000]);
    expect(calloutsBetween(8000, 8100)).toEqual([]);
    expect(calloutsBetween(7000, 13_000)).toEqual([8000, 12_000]);
  });
});

describe("timer properties", () => {
  it("any events never throw, and a stopped time is never negative", () => {
    const event = fc.oneof(
      fc.record({ type: fc.constant("press" as const), at: fc.nat(60_000) }),
      fc.record({ type: fc.constant("release" as const), at: fc.nat(60_000) }),
      fc.record({ type: fc.constant("tick" as const), at: fc.nat(60_000) }),
      fc.constant({ type: "cancel" as const }),
    );
    fc.assert(
      fc.property(
        fc.array(event, { maxLength: 40 }),
        fc.boolean(),
        fc.integer({ min: 1, max: 4 }),
        (events, inspection, phases) => {
          const sorted = [...events];
          let t = 0;
          const timed = sorted.map((e) =>
            e.type === "cancel" ? e : { ...e, at: (t += e.at % 3000) },
          );
          let s: TimerState = IDLE;
          for (const e of timed) {
            s = step(s, e, { holdMs: 300, inspection, phases });
            if (s.kind === "stopped") {
              expect(s.result.timeMs).toBeGreaterThanOrEqual(0);
              if (s.result.splits.length > 0) {
                expect(s.result.splits.reduce((a, b) => a + b, 0)).toBe(s.result.timeMs);
              }
            }
          }
        },
      ),
    );
  });

  it("counts a hold by its own times, even with no tick before the release", () => {
    const options = { holdMs: 300, inspection: false, phases: 1 };
    const held = step(IDLE, { type: "press", at: 0 }, options);
    expect(step(held, { type: "release", at: 299 }, options)).toEqual(IDLE);
    expect(step(held, { type: "release", at: 500 }, options)).toMatchObject({
      kind: "running",
      start: 500,
    });
  });
});
