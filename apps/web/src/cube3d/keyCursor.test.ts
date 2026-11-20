import { describe, expect, it } from "vitest";
import { nextPlace } from "./keyCursor";
import type { Project } from "./swipe";

// Seen from above the front right corner, like the 3D view: x right, y up, z toward you.
const COS = Math.cos(Math.PI / 6);
const project: Project = ([x, y, z]) => ({ x: (x - z) * COS * 100, y: ((x + z) * 0.5 - y) * 100 });

describe("the keyboard cursor for marking", () => {
  it("moves within a side", () => {
    expect(nextPlace(22, "ArrowUp", project)).toBe(19); // front middle, up to front top
    expect(nextPlace(22, "ArrowDown", project)).toBe(25);
    expect(nextPlace(22, "ArrowLeft", project)).toBe(21);
    expect(nextPlace(22, "ArrowRight", project)).toBe(23);
  });

  it("crosses onto the top and the right side", () => {
    expect(nextPlace(19, "ArrowUp", project)).toBe(7); // front top middle, up to the top's front middle
    expect(nextPlace(23, "ArrowRight", project)).toBe(12); // front right middle, over to the right side
  });

  it("stays put at an edge", () => {
    expect(nextPlace(21, "ArrowLeft", project)).toBe(21);
    expect(nextPlace(24, "ArrowDown", project)).toBe(24);
  });
});
