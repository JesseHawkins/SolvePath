import { beforeEach, describe, expect, it } from "vitest";
import { applyMoves, parseAlg, solvedState } from "@solvepath/cube-core";
import { useMarks } from "./marks";

describe("saved marks", () => {
  beforeEach(() => {
    localStorage.clear();
    useMarks.setState({ marks: {}, color: "pink", pattern: "ring", target: "piece" });
  });

  it("saves marks by sticker, so they follow the piece on any cube", () => {
    const turned = applyMoves(solvedState(), parseAlg("R U"));
    useMarks.getState().setColor("teal");
    useMarks.getState().tap(turned, 8);
    const ids = Object.keys(useMarks.getState().marks).map(Number);
    expect(ids).toHaveLength(3);
    // The stickers that were at those places, not the places.
    expect(ids.sort()).toEqual([8, 9, 20].map((p) => turned[p]!).sort());
    const saved = JSON.parse(localStorage.getItem("solvepath.marks")!) as {
      state: { marks: object; color: string };
    };
    expect(Object.keys(saved.state.marks)).toHaveLength(3);
    expect(saved.state.color).toBe("teal");
  });

  it("keeps only marks it understands", async () => {
    localStorage.setItem(
      "solvepath.marks",
      JSON.stringify({
        state: {
          marks: {
            3: { color: "pink", pattern: "dot" },
            99: { color: "pink", pattern: "dot" },
            4: { color: "gold", pattern: "dot" },
          },
          color: "plaid",
        },
        version: 1,
      }),
    );
    await useMarks.persist.rehydrate();
    expect(useMarks.getState().marks).toEqual({ 3: { color: "pink", pattern: "dot" } });
    expect(useMarks.getState().color).toBe("pink");
  });
});
