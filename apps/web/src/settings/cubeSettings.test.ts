import { beforeEach, describe, expect, it } from "vitest";
import { useCubeSettings } from "./cubeSettings";

describe("cube settings", () => {
  beforeEach(() => {
    localStorage.clear();
    useCubeSettings.setState({
      arrowStyle: "section",
      look: "standard",
      arrowLook: "solid",
      arrowClear: 0.5,
    });
  });

  it("starts with section arrows", () => {
    expect(useCubeSettings.getState().arrowStyle).toBe("section");
  });

  it("saves the arrow style on this device", () => {
    useCubeSettings.getState().setArrowStyle("face");
    const saved = JSON.parse(localStorage.getItem("solvepath.cube")!) as { state: unknown };
    expect(saved.state).toEqual({
      arrowStyle: "face",
      look: "standard",
      arrowLook: "solid",
      arrowClear: 0.5,
    });
  });

  it("saves the look, and ignores a look it doesn't know", async () => {
    useCubeSettings.getState().setLook("glass");
    await useCubeSettings.persist.rehydrate();
    expect(useCubeSettings.getState().look).toBe("glass");
    // (Setting the state saves it, so do that before writing the saved copy.)
    useCubeSettings.setState({ look: "standard" });
    localStorage.setItem(
      "solvepath.cube",
      JSON.stringify({ state: { arrowStyle: "face", look: "disco" }, version: 1 }),
    );
    await useCubeSettings.persist.rehydrate();
    expect(useCubeSettings.getState().look).toBe("standard");
    expect(useCubeSettings.getState().arrowStyle).toBe("face");
  });

  it("ignores a saved style it doesn't know", async () => {
    localStorage.setItem(
      "solvepath.cube",
      JSON.stringify({ state: { arrowStyle: "sparkles" }, version: 1 }),
    );
    await useCubeSettings.persist.rehydrate();
    expect(useCubeSettings.getState().arrowStyle).toBe("section");
  });

  it("loads a saved style", async () => {
    localStorage.setItem(
      "solvepath.cube",
      JSON.stringify({ state: { arrowStyle: "face" }, version: 1 }),
    );
    await useCubeSettings.persist.rehydrate();
    expect(useCubeSettings.getState().arrowStyle).toBe("face");
  });

  it("keeps the arrow look, and the see-through amount in range", async () => {
    useCubeSettings.getState().setArrowLook("inverted");
    useCubeSettings.getState().setArrowClear(5);
    expect(useCubeSettings.getState().arrowClear).toBe(0.85);
    useCubeSettings.getState().setArrowClear(-1);
    expect(useCubeSettings.getState().arrowClear).toBe(0.15);
    useCubeSettings.setState({ arrowLook: "solid" });
    localStorage.setItem(
      "solvepath.cube",
      JSON.stringify({ state: { arrowLook: "frosted", arrowClear: 9 }, version: 1 }),
    );
    await useCubeSettings.persist.rehydrate();
    expect(useCubeSettings.getState().arrowLook).toBe("frosted");
    expect(useCubeSettings.getState().arrowClear).toBe(0.15);
  });
});
