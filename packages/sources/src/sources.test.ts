import { parseAlg } from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { MoveFeed, SMART_CUBE_ENABLED, SmartCubeStub, type TimedMove } from "./index";

describe("move sources", () => {
  it("a move feed gives every listener each turn, in order, until it stops listening", () => {
    const feed = new MoveFeed("virtual");
    const heard: TimedMove[] = [];
    const stop = feed.subscribe((m) => heard.push(m));
    const [r, u] = parseAlg("R U");
    feed.push(r!, 10);
    feed.push(u!, 20);
    stop();
    feed.push(r!, 30);
    expect(heard.map((m) => m.time)).toEqual([10, 20]);
    expect(feed.listening).toBe(0);
  });

  it("smart cubes are switched off: the stub is never available and won't connect", async () => {
    expect(SMART_CUBE_ENABLED).toBe(false);
    const stub = new SmartCubeStub();
    expect(stub.available()).toBe(false);
    await expect(stub.connect()).rejects.toThrow(/aren't supported/);
    expect(await stub.read()).toBeNull();
  });
});
