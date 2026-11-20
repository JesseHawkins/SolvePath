import { beforeEach, describe, expect, it } from "vitest";
import { loadMixedUp, sameMixUp, saveMixedUp } from "./mixedUp";

describe("remembering mixed-up colors", () => {
  beforeEach(() => localStorage.clear());

  it("keeps the last scan's pair, and matches it in either order for the same cube", () => {
    saveMixedUp({ profile: "default", pair: ["red", "orange"] });
    const last = loadMixedUp();
    expect(sameMixUp(last, { profile: "default", pair: ["orange", "red"] })).toBe(true);
    expect(sameMixUp(last, { profile: "cube-2", pair: ["orange", "red"] })).toBe(false);
    expect(sameMixUp(last, { profile: "default", pair: ["blue", "green"] })).toBe(false);
    saveMixedUp(null);
    expect(loadMixedUp()).toBeNull();
  });

  it("ignores anything odd in storage", () => {
    localStorage.setItem("solvepath.scan.mixedUp", '{"profile":"x","pair":["red","pink"]}');
    expect(loadMixedUp()).toBeNull();
    localStorage.setItem("solvepath.scan.mixedUp", "not json");
    expect(loadMixedUp()).toBeNull();
  });
});
