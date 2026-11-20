import { defaultAlg, OLL, PLL } from "@solvepath/algs";
import { applyMoves, formatAlg, invertMoves, parseAlg, solvedState } from "@solvepath/cube-core";

/** White on top, green in front, with only this case left on the yellow side (the bottom). */
const caseState = (alg: string) =>
  applyMoves(solvedState(), [...parseAlg("x2"), ...invertMoves(parseAlg(alg))]);
import { afterEach, describe, expect, it } from "vitest";
import { cfopStages } from "./cfop";
import { setPreferredAlgs } from "./preferred";

describe("My algorithms (preferred algorithms)", () => {
  afterEach(() => setPreferredAlgs({}));

  const withTwo = [...OLL, ...PLL].filter((c) => c.algs.length > 1).slice(0, 6);

  it("has cases with more than one algorithm to pick from", () => {
    expect(withTwo.length).toBeGreaterThan(0);
  });

  it.each(withTwo.map((c) => [c.id, c] as const))("uses your pick for %s", (_id, entry) => {
    const other = entry.algs.find((a) => a.moves !== defaultAlg(entry))!.moves;
    const state = caseState(other);
    const kind = entry.set === "oll" ? "oll" : "pll";
    setPreferredAlgs({ [entry.id]: other });
    const stage = cfopStages(state, { twoLook: false, crossFace: "U" }).find(
      (s) => s.kind === kind,
    );
    expect(stage?.caseId).toBe(entry.id);
    expect(formatAlg(stage!.moves)).toContain(formatAlg(parseAlg(other)));
  });

  it("ignores a pick that isn't one of the case's algorithms", () => {
    const entry = withTwo[0]!;
    setPreferredAlgs({ [entry.id]: "R U R' U'" });
    const state = caseState(defaultAlg(entry));
    const stages = cfopStages(state, { twoLook: false, crossFace: "U" });
    expect(stages.some((s) => s.caseId === entry.id)).toBe(true);
  });
});
