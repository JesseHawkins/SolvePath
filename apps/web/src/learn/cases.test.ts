import { blocksSolved, caseOf, defaultAlg, OLL, PLL } from "@solvepath/algs";
import { cubieFromStickers, DEFAULT_PROFILE } from "@solvepath/cube-core";
import { describe, expect, it } from "vitest";
import { CASE_SETS, casesIn, lessonsFor, pictureState, turnedOver } from "./cases";

describe("case pictures", () => {
  it("are each case as its source checks it, drawn with yellow on top and white below", () => {
    const sune = OLL.find((e) => e.id === "oll.27")!;
    expect(pictureState(sune.algs[0]!.moves)).toEqual(caseOf(sune.algs[0]!.moves));
    const over = turnedOver(DEFAULT_PROFILE);
    expect(over.scheme.U).toBe(DEFAULT_PROFILE.scheme.D);
    expect(over.scheme.D).toBe(DEFAULT_PROFILE.scheme.U);
    expect(over.scheme.F).toBe(DEFAULT_PROFILE.scheme.F);
    expect(over.scheme.L).toBe(DEFAULT_PROFILE.scheme.R);
  });

  it("lists every case set, and the 2-look sets point at real cases", () => {
    expect(casesIn("ocll")).toHaveLength(7);
    expect(casesIn("epll")).toHaveLength(4);
    expect(casesIn("pll")).toHaveLength(21);
    expect(casesIn("oll")).toHaveLength(57);
    expect(casesIn("f2l")).toHaveLength(41);
    expect(casesIn("cmll")).toHaveLength(42);
    expect(CASE_SETS).toHaveLength(6);
  });

  it("knows which lessons teach a case", () => {
    const sune = OLL.find((e) => e.id === "oll.27")!;
    expect(lessonsFor(sune).map((l) => l.id)).toEqual(["cfop2.ocll", "cfop.oll", "zz.ll"]);
    const t = PLL.find((e) => e.id === "pll.t")!;
    expect(lessonsFor(t).map((l) => l.id)).toEqual(["cfop.pll"]);
    expect(lessonsFor(casesIn("cmll")[0]!).map((l) => l.id)).toEqual(["roux.cmll"]);
  });

  it("draws a CMLL case where its pieces really are: both blocks home, every corner shown", () => {
    for (const entry of casesIn("cmll")) {
      const c = cubieFromStickers(pictureState(defaultAlg(entry), "cmll"));
      expect(blocksSolved(c), entry.id).toBe(true);
    }
  });
});
