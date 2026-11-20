import { PLL } from "@solvepath/algs";
import { describe, expect, it } from "vitest";
import { cleanPreferred } from "./prefs";

describe("cleanPreferred", () => {
  const entry = PLL.find((c) => c.algs.length > 1)!;
  const pick = entry.algs[1]!.moves;

  it("keeps a pick that is one of the case's algorithms", () => {
    expect(cleanPreferred({ [entry.id]: pick })).toEqual({ [entry.id]: pick });
  });

  it("drops made-up moves, unknown cases, and anything that isn't text", () => {
    expect(cleanPreferred({ [entry.id]: "R U R' U'", "pll.nope": pick, "oll.27": 5 })).toEqual({});
    expect(cleanPreferred(null)).toEqual({});
    expect(cleanPreferred("pll.t")).toEqual({});
  });
});
