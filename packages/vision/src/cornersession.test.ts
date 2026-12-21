/** The live scan from start to finish: a pretend person does what it asks. */
import {
  applyMoves,
  DEFAULT_PROFILE,
  FACES,
  parseAlg,
  solvedState,
  type Face,
} from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { nameScannedColors, sameCube } from "./check";
import { hexToOklab, type Lab } from "./color";
import type { CornerSessionOptions } from "./cornersession";
import { scanLikeAPerson, STICKERED_COLORS, type PersonOptions } from "./synthetic";

const STATE = applyMoves(solvedState(), parseAlg("R U R' F2 D L' B U2 R2 F' L D'"));
const KNOWN = Object.fromEntries(
  FACES.map((f) => [f, hexToOklab(DEFAULT_PROFILE.displayColors[DEFAULT_PROFILE.scheme[f]])]),
) as Record<Face, Lab>;
const FRONT = { lightFrom: "front" } as const;

function scan(person: PersonOptions, options: Partial<CornerSessionOptions> = {}) {
  const run = scanLikeAPerson(
    STATE,
    { ...person, scene: { ...FRONT, ...person.scene } },
    { mirrored: false, knownColors: KNOWN, ...options },
  );
  const { result } = run;
  const right =
    result?.ok === true && sameCube(result.state, nameScannedColors(result.faceColors), STATE);
  return { ...run, right };
}

const LONG = { timeout: 240_000 };

describe("a two-corner scan", () => {
  for (const [name, person, options] of [
    ["stickerless", { seed: 3 }, {}],
    [
      "stickered",
      { seed: 4, turn: 1, scene: { style: "stickered", colors: STICKERED_COLORS } },
      {},
    ],
    ["flipped feed", { seed: 5, turn: 2, scene: { flipped: true } }, { mirrored: true }],
    ["taken with Space", { seed: 8 }, { mode: "manual" }],
  ] as [string, PersonOptions, Partial<CornerSessionOptions>][]) {
    it(`reads the right cube from two pictures: ${name}`, LONG, () => {
      const { captures, right } = scan(person, options);
      expect(captures).toEqual(["first", "second"]);
      expect(right).toBe(true);
    });
  }

  it("counts down 3, 2, 1, then asks to turn the cube over", LONG, () => {
    const { reports } = scan({ seed: 7 });
    const first = reports.findIndex((r) => r.captured);
    const counts = reports.slice(0, first).flatMap((r) => r.countdown ?? []);
    expect([...new Set(counts)]).toEqual([3, 2, 1]);
    expect(reports[first + 1]).toMatchObject({ step: "second", hint: "turn-over" });
  });

  it("asks for one more side when told to, and still reads the cube", LONG, () => {
    const { captures, right } = scan({ seed: 6 }, { alwaysAskExtra: true });
    expect(captures).toHaveLength(3);
    expect(captures[2]).toMatch(/^extra:/);
    expect(right).toBe(true);
  });

  it("asks for each side by itself when a side of the corner is dim", LONG, () => {
    const { captures, scan: session, right } = scan({ seed: 9, scene: { lightFrom: "side" } });
    expect(session.lowLight).toBe(true);
    expect(captures.filter((c) => c.startsWith("faces:"))).toHaveLength(6);
    expect(right).toBe(true);
  });

  it("takes no picture of a cube held too briefly, too far away, or off to one side", LONG, () => {
    expect(scan({ seed: 9, patience: 1 }).captures).toEqual([]);
    const far = scan({ seed: 10, patience: 3, scene: { distance: 13 } });
    expect(far.captures).toEqual([]);
    expect(far.reports.some((r) => r.hint === "closer")).toBe(true);
    const aside = scan({ seed: 10, patience: 3, scene: { offset: [0.9, 0.15, 0] } });
    expect(aside.captures).toEqual([]);
    expect(aside.reports.some((r) => r.hint === "center")).toBe(true);
  });
});
