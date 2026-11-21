import { describe, expect, it } from "vitest";
import { WALLPAPER_IDS, isWallpaperId, wallpaper, wallpaperCss } from "./wallpapers";

const input = { ink: "#ffffff", strength: 1, accent: "#3dd5ff", seed: 7 };

describe("wallpapers", () => {
  it("has the owner's ten, plus None", () => {
    expect(WALLPAPER_IDS).toHaveLength(11);
    expect(isWallpaperId("cube-grid")).toBe(true);
    expect(isWallpaperId("rings")).toBe(false);
  });

  it.each(WALLPAPER_IDS.filter((id) => id !== "none"))("%s draws a clean SVG", (id) => {
    const paper = wallpaper(id, { ...input, cube: Array(27).fill("#ff0000") })!;
    expect(paper.svg.startsWith("<svg")).toBe(true);
    expect(paper.svg).not.toMatch(/NaN|undefined|Infinity/);
    expect(paper.width).toBeGreaterThan(0);
    expect(paper.height).toBeGreaterThan(0);
    expect(wallpaperCss(paper).backgroundImage).toMatch(/^url\("data:image\/svg\+xml,/);
  });

  it("None draws nothing", () => {
    expect(wallpaper("none", input)).toBeNull();
    expect(wallpaperCss(null).backgroundImage).toBe("none");
  });

  it("Random: the same seed, the same picture; a new seed, a new one", () => {
    const a = wallpaper("random", input)!.svg;
    expect(wallpaper("random", input)!.svg).toBe(a);
    expect(wallpaper("random", { ...input, seed: 8 })!.svg).not.toBe(a);
  });

  it("Your cube uses the cube's colors", () => {
    const colors = Array.from({ length: 27 }, (_, i) => (i === 4 ? "#123456" : "#ffffff"));
    expect(wallpaper("your-cube", { ...input, cube: colors })!.svg).toContain("#123456");
  });

  it("uses the theme's ink, so it works in light themes too", () => {
    expect(wallpaper("dots", { ...input, ink: "#000000" })!.svg).toContain("#000000");
  });
});
