import { DEFAULT_PROFILE, type CubeProfile } from "@solvepath/cube-core";
import { beforeEach, describe, expect, it } from "vitest";
import { activeProfile, freeName, isProfile, MAX_PROFILES, useProfiles } from "./profiles";

const cube = (id: string, name = "speed"): CubeProfile => ({
  ...DEFAULT_PROFILE,
  id,
  name,
  measured: {
    white: [0.9, 0, 0],
    yellow: [0.85, 0, 0.15],
    green: [0.6, -0.15, 0.1],
    blue: [0.45, -0.05, -0.2],
    red: [0.55, 0.2, 0.1],
    orange: [0.7, 0.12, 0.15],
  },
});

describe("your cubes", () => {
  beforeEach(() => {
    localStorage.clear();
    useProfiles.setState({ profiles: [], activeId: "default" });
  });

  it("uses the standard cube until one is saved, then the saved one", () => {
    expect(activeProfile().id).toBe("default");
    useProfiles.getState().save(cube("a"));
    expect(activeProfile().id).toBe("a");
    useProfiles.getState().setActive("default");
    expect(activeProfile().id).toBe("default");
    useProfiles.getState().setActive("nope");
    expect(activeProfile().id).toBe("default");
  });

  it("goes back to the standard cube when the one in use is removed", () => {
    useProfiles.getState().save(cube("a"));
    useProfiles.getState().remove("a");
    expect(activeProfile().id).toBe("default");
    expect(useProfiles.getState().profiles).toEqual([]);
  });

  it("names cubes from the list, numbering repeats", () => {
    const saved = [cube("a", "speed"), cube("b", "speed 2")];
    expect(freeName(saved, "speed")).toBe("speed 3");
    expect(freeName(saved, "big")).toBe("big");
    useProfiles.setState({ profiles: saved, activeId: "a" });
    useProfiles.getState().rename("a", "speed");
    expect(useProfiles.getState().profiles.find((p) => p.id === "a")?.name).toBe("speed");
  });

  it("changes a saved cube without changing the one in use", () => {
    useProfiles.getState().save(cube("a"));
    useProfiles.getState().save(cube("b"));
    useProfiles.getState().update({ ...cube("a"), marked: "orange" });
    expect(activeProfile().id).toBe("b");
    expect(useProfiles.getState().profiles.find((p) => p.id === "a")?.marked).toBe("orange");
  });

  it("keeps at most a dozen cubes", () => {
    for (let i = 0; i < MAX_PROFILES + 3; i++) useProfiles.getState().save(cube(`c${i}`));
    expect(useProfiles.getState().profiles).toHaveLength(MAX_PROFILES);
  });

  it("drops anything odd from storage instead of trusting it", async () => {
    localStorage.setItem(
      "solvepath.profiles",
      JSON.stringify({
        state: {
          profiles: [
            cube("good"),
            { ...cube("typed"), name: "Bob's cube" },
            {
              ...cube("bad-color"),
              displayColors: { ...DEFAULT_PROFILE.displayColors, red: "red" },
            },
            { ...cube("same"), scheme: { ...DEFAULT_PROFILE.scheme, U: "green" } },
            { ...cube("default") },
            "nonsense",
          ],
          activeId: "typed",
        },
        version: 1,
      }),
    );
    await useProfiles.persist.rehydrate();
    expect(useProfiles.getState().profiles.map((p) => p.id)).toEqual(["good"]);
    expect(activeProfile().id).toBe("default");
    expect(isProfile(cube("x"))).toBe(true);
  });
});
